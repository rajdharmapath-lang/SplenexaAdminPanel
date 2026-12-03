const studyFileRepository = require('../db/study-file.repository');
const { getClient } = require('../db/supabase');
const feePlanRepository = require('../db/fee-plan.repository');

const MAX_FILE_SIZE = 1024 * 1024 * 1024;
const EXTENSIONS_BY_MIME = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};
const AREA_TYPES = {
  pdf: { bucketName: 'PDF', mimeTypes: ['application/pdf'], productId: 'pdf-library' },
  image_bank: {
    bucketName: 'Image Bank',
    mimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    productId: 'image-based-test',
  },
};

function safePathSegment(value) {
  return value
    .normalize('NFKC')
    .replace(/[\/\\?%*:|"<>]/g, '_')
    .replace(/[\u0000-\u001f\u007f]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim()
    .slice(0, 180);
}

function parseUploadMetadata(body, adminId) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'File details are required.' };
  }
  const areaType = typeof body.areaType === 'string' ? body.areaType : '';
  const area = AREA_TYPES[areaType];
  const accessType = body.accessType === undefined ? 'Paid' : body.accessType;
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const materialTitle = typeof body.materialTitle === 'string' ? body.materialTitle.trim() : '';
  const originalFileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
  const fileSize = Number(body.fileSize);
  const publishingStatus = body.publishingStatus;
  const scheduledAt = body.scheduledAt || null;

  if (!area || !subject || subject.length > 120 || !materialTitle || materialTitle.length > 180) {
    return { error: 'Select an area type and subject, and enter a material title within 180 characters.' };
  }
  if (!['Paid', 'Free'].includes(accessType)) {
    return { error: 'Choose whether this material is Paid or Free.' };
  }
  if (
    !originalFileName ||
    originalFileName.length > 255 ||
    originalFileName !== originalFileName.split(/[\\/]/).pop() ||
    !area.mimeTypes.includes(mimeType) ||
    !Number.isSafeInteger(fileSize) ||
    fileSize < 1 ||
    fileSize > MAX_FILE_SIZE
  ) {
    return { error: 'Choose a supported file no larger than 1 GB.' };
  }
  if (!['Draft', 'Published', 'Scheduled'].includes(publishingStatus)) {
    return { error: 'Choose a valid publishing status.' };
  }
  if (publishingStatus === 'Scheduled') {
    const scheduledTime = Date.parse(scheduledAt);
    if (!scheduledAt || !Number.isFinite(scheduledTime) || scheduledTime <= Date.now()) {
      return { error: 'Choose a future publication date and time.' };
    }
  } else if (scheduledAt) {
    return { error: 'A scheduled publication time is only valid for scheduled files.' };
  }

  const extension = originalFileName.match(/\.[a-zA-Z0-9]{1,10}$/)?.[0].toLowerCase();
  const titleExtension = materialTitle.match(/\.[a-zA-Z0-9]{1,10}$/)?.[0];
  if (!extension || !EXTENSIONS_BY_MIME[mimeType]?.includes(extension)) {
    return { error: 'The file extension must match its selected file type.' };
  }
  const safeSubject = safePathSegment(subject);
  const safeTitle = safePathSegment(titleExtension
    ? materialTitle.slice(0, -titleExtension.length)
    : materialTitle);
  if (!safeSubject || !safeTitle) {
    return { error: 'Subject and material title must contain valid file-name characters.' };
  }
  const objectPath = `${safeSubject}/${safeTitle}${extension}`;

  return {
    file: {
      areaType,
      accessType,
      subject,
      materialTitle,
      instructor: typeof body.instructor === 'string' ? body.instructor.trim().slice(0, 180) : '',
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 10000) : '',
      bucketName: area.bucketName,
      objectPath,
      originalFileName,
      mimeType,
      fileSize,
      publishingStatus,
      scheduledAt,
      allowDownload: body.allowDownload === true,
      showInCurriculum: body.showInCurriculum !== false,
      featuredMaterial: body.featuredMaterial === true,
      enableComments: body.enableComments === true,
      createdBy: adminId,
    },
  };
}

function getStorageEndpoint() {
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  if (!supabaseUrl) {
    const error = new Error('Supabase backend is not configured.');
    error.code = 'SUPABASE_NOT_CONFIGURED';
    throw error;
  }
  const url = new URL(supabaseUrl);
  const projectRef = url.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i)?.[1];
  const host = projectRef ? `https://${projectRef}.storage.supabase.co` : url.origin;
  return `${host}/storage/v1/upload/resumable/sign`;
}

async function createUploadIntent(req, res, next) {
  const parsed = parseUploadMetadata(req.body, req.adminSession.admin_id);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  try {
    let file;
    try {
      file = await studyFileRepository.createFile(parsed.file);
    } catch (error) {
      if (error.code !== '23505') throw error;
      file = await studyFileRepository.getPendingFileByObjectPath(
        parsed.file.objectPath,
        req.adminSession.admin_id,
      );
      if (!file || !samePendingUpload(file, parsed.file)) {
        return res.status(409).json({ message: 'A file already exists at this subject and material title.' });
      }
      const folder = file.objectPath.slice(0, file.objectPath.lastIndexOf('/'));
      const filename = file.objectPath.slice(file.objectPath.lastIndexOf('/') + 1);
      const { data: objects, error: listError } = await getClient().storage
        .from(file.bucketName)
        .list(folder, { search: filename, limit: 100 });
      if (listError) throw listError;
      const existingObject = (objects || []).find((item) => item.name === filename);
      if (existingObject) {
        if (Number(existingObject.metadata?.size) !== file.fileSize) {
          return res.status(409).json({ message: 'A different file already exists at this upload path.' });
        }
        const uploaded = await studyFileRepository.markFileUploaded(file.id, req.adminSession.admin_id);
        if (!uploaded) {
          return res.status(409).json({ message: 'The upload was already finalized or is no longer available.' });
        }
        return res.json({ fileId: uploaded.id, uploadComplete: true, file: uploaded });
      }
    }

    const { data, error } = await getClient().storage
      .from(file.bucketName)
      .createSignedUploadUrl(file.objectPath, { upsert: false });
    if (error) {
      await studyFileRepository.deletePendingFile(file.id, req.adminSession.admin_id);
      return res.status(502).json({ message: `Could not prepare the storage upload: ${error.message}` });
    }
    return res.status(201).json({
      fileId: file.id,
      bucketName: file.bucketName,
      objectPath: file.objectPath,
      uploadToken: data.token,
      endpoint: getStorageEndpoint(),
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'A file already exists at this subject and material title.' });
    }
    return next(error);
  }
}

function samePendingUpload(existing, requested) {
  return existing.createdBy === requested.createdBy &&
    existing.areaType === requested.areaType &&
    existing.accessType === requested.accessType &&
    existing.subject === requested.subject &&
    existing.materialTitle === requested.materialTitle &&
    existing.bucketName === requested.bucketName &&
    existing.objectPath === requested.objectPath &&
    existing.originalFileName === requested.originalFileName &&
    existing.mimeType === requested.mimeType &&
    existing.fileSize === requested.fileSize &&
    existing.instructor === requested.instructor &&
    existing.description === requested.description &&
    existing.publishingStatus === requested.publishingStatus &&
    existing.scheduledAt === requested.scheduledAt &&
    existing.allowDownload === requested.allowDownload &&
    existing.showInCurriculum === requested.showInCurriculum &&
    existing.featuredMaterial === requested.featuredMaterial &&
    existing.enableComments === requested.enableComments;
}

async function completeUpload(req, res, next) {
  try {
    const file = await studyFileRepository.getFileById(req.params.fileId);
    if (!file || file.createdBy !== req.adminSession.admin_id || file.uploadStatus !== 'pending') {
      return res.status(404).json({ message: 'The pending file upload was not found.' });
    }
    const folder = file.objectPath.slice(0, file.objectPath.lastIndexOf('/'));
    const filename = file.objectPath.slice(file.objectPath.lastIndexOf('/') + 1);
    const { data: objects, error } = await getClient().storage
      .from(file.bucketName)
      .list(folder, { search: filename, limit: 100 });
    if (error) throw error;
    const object = (objects || []).find((item) => item.name === filename);
    if (!object) {
      return res.status(409).json({ message: 'The file has not finished uploading to storage.' });
    }
    const uploadedSize = Number(object.metadata?.size);
    if (!Number.isFinite(uploadedSize) || uploadedSize !== file.fileSize) {
      return res.status(409).json({ message: 'The uploaded file size does not match the selected file.' });
    }
    const uploaded = await studyFileRepository.markFileUploaded(file.id, req.adminSession.admin_id);
    if (!uploaded) {
      return res.status(409).json({ message: 'The upload was already finalized or is no longer available.' });
    }
    return res.json({ file: uploaded });
  } catch (error) {
    return next(error);
  }
}

async function deleteAdminFile(req, res, next) {
  try {
    const file = await studyFileRepository.getFileById(req.params.fileId);
    if (!file) return res.status(404).json({ message: 'File not found.' });
    const { error } = await getClient().storage
      .from(file.bucketName)
      .remove([file.objectPath]);
    if (error) throw error;
    await studyFileRepository.deleteFile(file.id);
    return res.json({ deleted: true });
  } catch (error) {
    return next(error);
  }
}

function parseAdminFileUpdate(existing, body, adminId) {
  const parsed = parseUploadMetadata({
    ...body,
    accessType: body?.accessType ?? existing.accessType ?? 'Paid',
    fileName: body?.fileName || existing.originalFileName,
    mimeType: body?.mimeType || existing.mimeType,
    fileSize: body?.fileSize ?? existing.fileSize,
  }, existing.createdBy || adminId);
  return parsed;
}

async function destinationIsAvailable(existingFile, updatedFile) {
  const existingId = await studyFileRepository.getFileByBucketPath(
    updatedFile.bucketName,
    updatedFile.objectPath,
  );
  return !existingId || existingId === existingFile.id;
}

async function storageObjectExists(bucketName, objectPath) {
  const folder = objectPath.slice(0, objectPath.lastIndexOf('/'));
  const filename = objectPath.slice(objectPath.lastIndexOf('/') + 1);
  const { data, error } = await getClient().storage
    .from(bucketName)
    .list(folder, { search: filename, limit: 100 });
  if (error) throw error;
  return (data || []).some((item) => item.name === filename);
}

async function moveStorageObject(fromFile, toFile) {
  const options = fromFile.bucketName === toFile.bucketName
    ? undefined
    : { destinationBucket: toFile.bucketName };
  const { error } = await getClient().storage
    .from(fromFile.bucketName)
    .move(fromFile.objectPath, toFile.objectPath, options);
  if (error) throw error;
}

async function getAdminFileForEditor(req, res, next) {
  try {
    const file = await studyFileRepository.getFileById(req.params.fileId);
    if (!file) return res.status(404).json({ message: 'File not found.' });
    let previewUrl = null;
    if (file.uploadStatus === 'uploaded') {
      const { data, error } = await getClient().storage
        .from(file.bucketName)
        .createSignedUrl(file.objectPath, 60 * 60);
      if (error) throw error;
      previewUrl = data.signedUrl;
    }
    return res.json({ file, previewUrl });
  } catch (error) {
    return next(error);
  }
}

async function updateAdminFile(req, res, next) {
  try {
    const existing = await studyFileRepository.getFileById(req.params.fileId);
    if (!existing) return res.status(404).json({ message: 'File not found.' });
    const parsed = parseAdminFileUpdate(existing, req.body, req.adminSession.admin_id);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const updatedFile = parsed.file;
    if (!await destinationIsAvailable(existing, updatedFile)) {
      return res.status(409).json({ message: 'A file already exists at the selected subject and title.' });
    }

    const locationChanged = existing.bucketName !== updatedFile.bucketName ||
      existing.objectPath !== updatedFile.objectPath;
    const hasUploadedObject = existing.uploadStatus === 'uploaded';
    if (locationChanged && hasUploadedObject && await storageObjectExists(updatedFile.bucketName, updatedFile.objectPath)) {
      return res.status(409).json({ message: 'A storage file already exists at the selected subject and title.' });
    }

    if (locationChanged && hasUploadedObject) {
      try {
        await moveStorageObject(existing, updatedFile);
      } catch (error) {
        return next(error);
      }
    }

    let updated;
    try {
      updated = await studyFileRepository.updateFileDetails(existing.id, updatedFile);
    } catch (error) {
      if (locationChanged && hasUploadedObject) {
        try {
          await moveStorageObject(updatedFile, existing);
        } catch (rollbackError) {
          return next(new Error(
            `File details could not be saved (${error.message}), and storage rollback failed (${rollbackError.message}).`,
          ));
        }
      }
      return next(error);
    }
    if (!updated) {
      if (locationChanged && hasUploadedObject) {
        try {
          await moveStorageObject(updatedFile, existing);
        } catch (rollbackError) {
          return next(new Error(`File was not found after its storage object moved, and rollback failed: ${rollbackError.message}`));
        }
      }
      return res.status(404).json({ message: 'File not found.' });
    }
    return res.json({ file: updated });
  } catch (error) {
    return next(error);
  }
}

async function createEditUploadIntent(req, res, next) {
  try {
    const existing = await studyFileRepository.getFileById(req.params.fileId);
    if (!existing) return res.status(404).json({ message: 'File not found.' });
    const parsed = parseAdminFileUpdate(existing, req.body, req.adminSession.admin_id);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    if (!await destinationIsAvailable(existing, parsed.file)) {
      return res.status(409).json({ message: 'A file already exists at the selected subject and title.' });
    }

    const sameLocation = existing.bucketName === parsed.file.bucketName &&
      existing.objectPath === parsed.file.objectPath;
    if (!sameLocation && await storageObjectExists(parsed.file.bucketName, parsed.file.objectPath)) {
      return res.status(409).json({ message: 'A storage file already exists at the selected subject and title.' });
    }

    const { data, error } = await getClient().storage
      .from(parsed.file.bucketName)
      .createSignedUploadUrl(parsed.file.objectPath, { upsert: sameLocation });
    if (error) {
      return res.status(502).json({ message: `Could not prepare the file upload: ${error.message}` });
    }
    return res.status(201).json({
      fileId: existing.id,
      bucketName: parsed.file.bucketName,
      objectPath: parsed.file.objectPath,
      uploadToken: data.token,
      endpoint: getStorageEndpoint(),
    });
  } catch (error) {
    return next(error);
  }
}

async function completeAdminFileEdit(req, res, next) {
  try {
    const existing = await studyFileRepository.getFileById(req.params.fileId);
    if (!existing) return res.status(404).json({ message: 'File not found.' });
    const parsed = parseAdminFileUpdate(existing, req.body, req.adminSession.admin_id);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const updatedFile = parsed.file;
    if (!await destinationIsAvailable(existing, updatedFile)) {
      return res.status(409).json({ message: 'A file already exists at the selected subject and title.' });
    }

    const folder = updatedFile.objectPath.slice(0, updatedFile.objectPath.lastIndexOf('/'));
    const objectName = updatedFile.objectPath.slice(updatedFile.objectPath.lastIndexOf('/') + 1);
    const { data: objects, error } = await getClient().storage
      .from(updatedFile.bucketName)
      .list(folder, { search: objectName, limit: 100 });
    if (error) throw error;
    const object = (objects || []).find((item) => item.name === objectName);
    if (!object || Number(object.metadata?.size) !== updatedFile.fileSize) {
      return res.status(409).json({ message: 'The replacement file size does not match the selected file.' });
    }

    const locationChanged = existing.bucketName !== updatedFile.bucketName ||
      existing.objectPath !== updatedFile.objectPath;
    let updated;
    try {
      updated = await studyFileRepository.updateFileDetails(existing.id, updatedFile, true);
    } catch (updateError) {
      if (locationChanged) {
        const { error: cleanupError } = await getClient().storage
          .from(updatedFile.bucketName)
          .remove([updatedFile.objectPath]);
        if (cleanupError) {
          return next(new Error(
            `File details could not be saved (${updateError.message}), and the new storage object could not be removed (${cleanupError.message}).`,
          ));
        }
      }
      return next(updateError);
    }
    if (!updated) return res.status(404).json({ message: 'File not found.' });
    if (locationChanged && existing.uploadStatus === 'uploaded') {
      const { error: cleanupError } = await getClient().storage
        .from(existing.bucketName)
        .remove([existing.objectPath]);
      if (cleanupError) {
        return res.status(502).json({
          message: `File details were saved, but the previous storage object could not be removed: ${cleanupError.message}`,
        });
      }
    }
    return res.json({ file: updated });
  } catch (error) {
    return next(error);
  }
}

async function getAdminFiles(_req, res, next) {
  try {
    return res.json({ files: await studyFileRepository.getAdminFiles() });
  } catch (error) {
    return next(error);
  }
}

async function canReadFile(userId, file) {
  if (file.accessType === 'Free') return true;
  const entitlements = await feePlanRepository.getUserEntitlements(userId);
  const productIds = new Set(
    entitlements.flatMap((entitlement) => entitlement.productIds || []).map(String),
  );
  return productIds.has(AREA_TYPES[file.areaType]?.productId);
}

async function getAppFiles(req, res, next) {
  const areaType = typeof req.query.areaType === 'string' ? req.query.areaType : '';
  if (!AREA_TYPES[areaType]) {
    return res.status(400).json({ message: 'Choose a valid file area type.' });
  }
  try {
    const files = await studyFileRepository.getAppFiles(areaType);
    return res.json({
      files: files.map((file) => ({
        id: file.id,
        areaType: file.areaType,
        accessType: file.accessType,
        subject: file.subject,
        materialTitle: file.materialTitle,
        instructor: file.instructor,
        description: file.description,
        mimeType: file.mimeType,
        fileSize: file.fileSize,
        allowDownload: file.allowDownload,
        featuredMaterial: file.featuredMaterial,
        createdAt: file.createdAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

async function getAppFileContent(req, res, next) {
  const download = req.query.download === 'true';
  try {
    const file = await studyFileRepository.getFileById(req.params.fileId);
    if (!file || file.uploadStatus !== 'uploaded' || !file.showInCurriculum) {
      return res.status(404).json({ message: 'File not found.' });
    }
    if (!await canReadFile(req.user.id, file)) {
      return res.status(403).json({ message: 'Upgrade access to open this file.' });
    }
    if (download && !file.allowDownload) {
      return res.status(403).json({ message: 'Downloading is disabled for this file.' });
    }
    const { data, error } = await getClient().storage
      .from(file.bucketName)
      .createSignedUrl(file.objectPath, 60 * 60, download ? { download: file.originalFileName } : {});
    if (error) throw error;
    return res.json({
      url: data.signedUrl,
      mimeType: file.mimeType,
      fileName: file.originalFileName,
      allowDownload: file.allowDownload,
    });
  } catch (error) {
    return next(error);
  }
}

async function getAppHighlights(req, res, next) {
  try {
    const file = await studyFileRepository.getFileById(req.params.fileId);
    if (!file || file.uploadStatus !== 'uploaded') {
      return res.status(404).json({ message: 'File not found.' });
    }
    if (!await canReadFile(req.user.id, file)) {
      return res.status(403).json({ message: 'Upgrade access to open this file.' });
    }
    return res.json({ highlights: await studyFileRepository.getHighlights(file.id, req.user.id) });
  } catch (error) {
    return next(error);
  }
}

function validateHighlight(body) {
  const pageNumber = Number(body?.pageNumber);
  const selectedText = typeof body?.selectedText === 'string' ? body.selectedText : '';
  const rectangles = body?.rectangles;
  if (
    !Number.isSafeInteger(pageNumber) ||
    pageNumber < 1 ||
    selectedText.length > 5000 ||
    !Array.isArray(rectangles) ||
    rectangles.length < 1 ||
    rectangles.length > 100 ||
    rectangles.some((rectangle) =>
      !rectangle ||
      typeof rectangle !== 'object' ||
      ['x', 'y', 'width', 'height'].some((key) =>
        !Number.isFinite(rectangle[key]) || rectangle[key] < 0 || rectangle[key] > 1,
      ) ||
      rectangle.width === 0 ||
      rectangle.height === 0,
    )
  ) {
    return null;
  }
  return { pageNumber, selectedText, rectangles };
}

async function createAppHighlight(req, res, next) {
  const highlight = validateHighlight(req.body);
  if (!highlight) return res.status(400).json({ message: 'Highlight selection is invalid.' });
  try {
    const file = await studyFileRepository.getFileById(req.params.fileId);
    if (!file || file.uploadStatus !== 'uploaded') {
      return res.status(404).json({ message: 'File not found.' });
    }
    if (!await canReadFile(req.user.id, file)) {
      return res.status(403).json({ message: 'Upgrade access to open this file.' });
    }
    return res.status(201).json({
      highlight: await studyFileRepository.createHighlight(file.id, req.user.id, highlight),
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteAppHighlight(req, res, next) {
  try {
    const deleted = await studyFileRepository.deleteHighlight(
      req.params.fileId,
      req.params.highlightId,
      req.user.id,
    );
    if (!deleted) return res.status(404).json({ message: 'Highlight not found.' });
    return res.json({ deleted: true });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  parseUploadMetadata,
  parseAdminFileUpdate,
  getStorageEndpoint,
  samePendingUpload,
  createUploadIntent,
  completeUpload,
  getAdminFileForEditor,
  updateAdminFile,
  createEditUploadIntent,
  completeAdminFileEdit,
  deleteAdminFile,
  getAdminFiles,
  getAppFiles,
  getAppFileContent,
  canReadFile,
  getAppHighlights,
  createAppHighlight,
  deleteAppHighlight,
};
