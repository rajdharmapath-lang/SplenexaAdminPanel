const videoRepository = require('../db/video.repository');
const supabase = require('../db/supabase');
const feePlanRepository = require('../db/fee-plan.repository');

const VIDEO_BUCKET = 'Video';
const MAX_VIDEO_SIZE = 10 * 1024 * 1024 * 1024;
const MAX_THUMBNAIL_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_DURATION_SECONDS = 2 * 60 * 60;
const VIDEO_EXTENSIONS_BY_MIME = {
  'video/mp4': ['.mp4'],
  'video/quicktime': ['.mov'],
  'video/x-msvideo': ['.avi'],
  'video/x-matroska': ['.mkv'],
};
const THUMBNAIL_EXTENSIONS_BY_MIME = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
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
    return { error: 'Video details are required.' };
  }

  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const videoTitle = typeof body.videoTitle === 'string' ? body.videoTitle.trim() : '';
  const accessType = body.accessType === undefined ? 'Paid' : body.accessType;
  const videoFileName = typeof body.videoFileName === 'string' ? body.videoFileName.trim() : '';
  const videoMimeType = typeof body.videoMimeType === 'string' ? body.videoMimeType.trim().toLowerCase() : '';
  const videoFileSize = Number(body.videoFileSize);
  const thumbnailFileName = typeof body.thumbnailFileName === 'string'
    ? body.thumbnailFileName.trim()
    : '';
  const thumbnailMimeType = typeof body.thumbnailMimeType === 'string'
    ? body.thumbnailMimeType.trim().toLowerCase()
    : '';
  const thumbnailFileSize = Number(body.thumbnailFileSize);
  const publishingStatus = body.publishingStatus;
  const scheduledAt = body.scheduledAt || null;
  const durationSeconds = body.durationSeconds == null ? null : Number(body.durationSeconds);

  if (!subject || subject.length > 120 || !videoTitle || videoTitle.length > 180) {
    return { error: 'Select a subject and enter a video title within 180 characters.' };
  }
  if (!['Paid', 'Free'].includes(accessType)) {
    return { error: 'Choose whether this video is Paid or Free.' };
  }
  if (
    !videoFileName ||
    videoFileName.length > 255 ||
    videoFileName !== videoFileName.split(/[\\/]/).pop() ||
    !VIDEO_EXTENSIONS_BY_MIME[videoMimeType] ||
    !Number.isSafeInteger(videoFileSize) ||
    videoFileSize < 1 ||
    videoFileSize > MAX_VIDEO_SIZE
  ) {
    return { error: 'Choose an MP4, MOV, AVI, or MKV video no larger than 10 GB.' };
  }
  if (
    !thumbnailFileName ||
    thumbnailFileName.length > 255 ||
    thumbnailFileName !== thumbnailFileName.split(/[\\/]/).pop() ||
    !THUMBNAIL_EXTENSIONS_BY_MIME[thumbnailMimeType] ||
    !Number.isSafeInteger(thumbnailFileSize) ||
    thumbnailFileSize < 1 ||
    thumbnailFileSize > MAX_THUMBNAIL_SIZE
  ) {
    return { error: 'Choose a JPG or PNG thumbnail no larger than 10 MB.' };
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
    return { error: 'A scheduled publication time is only valid for scheduled videos.' };
  }
  if (
    durationSeconds !== null &&
    (!Number.isSafeInteger(durationSeconds) ||
      durationSeconds < 1 ||
      durationSeconds > MAX_VIDEO_DURATION_SECONDS)
  ) {
    return { error: 'Video duration must be no longer than 2 hours.' };
  }
  if (durationSeconds === null) {
    return { error: 'Wait for the video duration to load before uploading.' };
  }

  const videoExtension = videoFileName.match(/\.[a-zA-Z0-9]{1,10}$/)?.[0].toLowerCase();
  const thumbnailExtension = thumbnailFileName.match(/\.[a-zA-Z0-9]{1,10}$/)?.[0].toLowerCase();
  if (!videoExtension || !VIDEO_EXTENSIONS_BY_MIME[videoMimeType].includes(videoExtension)) {
    return { error: 'The video extension must match its selected file type.' };
  }
  if (
    !thumbnailExtension ||
    !THUMBNAIL_EXTENSIONS_BY_MIME[thumbnailMimeType].includes(thumbnailExtension)
  ) {
    return { error: 'The thumbnail extension must match its selected file type.' };
  }

  const safeSubject = safePathSegment(subject);
  const titleWithoutExtension = videoTitle.replace(/\.(mp4|mov|avi|mkv)$/i, '');
  const safeTitle = safePathSegment(titleWithoutExtension);
  if (!safeSubject || !safeTitle) {
    return { error: 'Subject and video title must contain valid file-name characters.' };
  }

  return {
    video: {
      subject,
      videoTitle,
      accessType,
      instructor: typeof body.instructor === 'string' ? body.instructor.trim().slice(0, 180) : '',
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 10000) : '',
      bucketName: VIDEO_BUCKET,
      videoObjectPath: `videos/${safeSubject}/${safeTitle}${videoExtension}`,
      originalVideoFileName: videoFileName,
      videoMimeType,
      videoFileSize,
      thumbnailObjectPath: `thumbnails/${safeSubject}/${safeTitle}${thumbnailExtension}`,
      originalThumbnailFileName: thumbnailFileName,
      thumbnailMimeType,
      thumbnailFileSize,
      durationSeconds,
      publishingStatus,
      scheduledAt,
      allowDownload: body.allowDownload === true,
      showInCurriculum: body.showInCurriculum !== false,
      featuredVideo: body.featuredVideo === true,
      enableComments: body.enableComments === true,
      createdBy: adminId,
    },
  };
}

function parseVideoMetadata(body, defaultAccessType = 'Paid') {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Video details are required.' };
  }

  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const videoTitle = typeof body.videoTitle === 'string' ? body.videoTitle.trim() : '';
  const accessType = body.accessType === undefined ? defaultAccessType : body.accessType;
  const instructor = typeof body.instructor === 'string' ? body.instructor.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const durationSeconds = Number(body.durationSeconds);
  const publishingStatus = body.publishingStatus;
  const scheduledAt = body.scheduledAt || null;

  if (!subject || subject.length > 120 || !videoTitle || videoTitle.length > 180) {
    return { error: 'Select a subject and enter a video title within 180 characters.' };
  }
  if (!['Paid', 'Free'].includes(accessType)) {
    return { error: 'Choose whether this video is Paid or Free.' };
  }
  if (instructor.length > 180 || description.length > 10000) {
    return { error: 'Instructor or description exceeds the allowed length.' };
  }
  if (!Number.isSafeInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
    return { error: 'Video duration must be no longer than 2 hours.' };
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
    return { error: 'A scheduled publication time is only valid for scheduled videos.' };
  }
  if (
    typeof body.allowDownload !== 'boolean' ||
    typeof body.showInCurriculum !== 'boolean' ||
    typeof body.featuredVideo !== 'boolean' ||
    typeof body.enableComments !== 'boolean'
  ) {
    return { error: 'Choose valid video settings.' };
  }

  return {
    video: {
      subject,
      videoTitle,
      accessType,
      instructor,
      description,
      durationSeconds,
      publishingStatus,
      scheduledAt,
      allowDownload: body.allowDownload,
      showInCurriculum: body.showInCurriculum,
      featuredVideo: body.featuredVideo,
      enableComments: body.enableComments,
    },
  };
}

function samePendingVideo(existing, requested) {
  return existing.createdBy === requested.createdBy &&
    existing.subject === requested.subject &&
    existing.videoTitle === requested.videoTitle &&
    existing.accessType === requested.accessType &&
    existing.videoObjectPath === requested.videoObjectPath &&
    existing.originalVideoFileName === requested.originalVideoFileName &&
    existing.videoMimeType === requested.videoMimeType &&
    existing.videoFileSize === requested.videoFileSize &&
    existing.thumbnailObjectPath === requested.thumbnailObjectPath &&
    existing.originalThumbnailFileName === requested.originalThumbnailFileName &&
    existing.thumbnailMimeType === requested.thumbnailMimeType &&
    existing.thumbnailFileSize === requested.thumbnailFileSize &&
    existing.instructor === requested.instructor &&
    existing.description === requested.description &&
    existing.durationSeconds === requested.durationSeconds &&
    existing.publishingStatus === requested.publishingStatus &&
    existing.scheduledAt === requested.scheduledAt &&
    existing.allowDownload === requested.allowDownload &&
    existing.showInCurriculum === requested.showInCurriculum &&
    existing.featuredVideo === requested.featuredVideo &&
    existing.enableComments === requested.enableComments;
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

async function getStorageObject(bucketName, objectPath) {
  const folder = objectPath.slice(0, objectPath.lastIndexOf('/'));
  const fileName = objectPath.slice(objectPath.lastIndexOf('/') + 1);
  const { data, error } = await supabase.getClient().storage
    .from(bucketName)
    .list(folder, { search: fileName, limit: 100 });
  if (error) throw error;
  return (data || []).find((object) => object.name === fileName) || null;
}

async function createStorageUploadIntent(videoId, objectPath, mimeType) {
  const { data, error } = await supabase.getClient().storage
    .from(VIDEO_BUCKET)
    .createSignedUploadUrl(objectPath, { upsert: true });
  if (error) throw error;
  return {
    fileId: videoId,
    bucketName: VIDEO_BUCKET,
    objectPath,
    mimeType,
    uploadToken: data.token,
    endpoint: getStorageEndpoint(),
  };
}

async function createUploadIntent(req, res, next) {
  const parsed = parseUploadMetadata(req.body, req.adminSession.admin_id);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  let video;
  let createdVideo = false;
  try {
    try {
      video = await videoRepository.createVideo(parsed.video);
      createdVideo = true;
    } catch (error) {
      if (error.code !== '23505') throw error;
      video = await videoRepository.getPendingVideoByPath(
        parsed.video.videoObjectPath,
        req.adminSession.admin_id,
      );
      if (!video || !samePendingVideo(video, parsed.video)) {
        return res.status(409).json({ message: 'A video already exists at this subject and title.' });
      }
      const [storedVideo, storedThumbnail] = await Promise.all([
        getStorageObject(video.bucketName, video.videoObjectPath),
        getStorageObject(video.bucketName, video.thumbnailObjectPath),
      ]);
      if (
        Number(storedVideo?.metadata?.size) === video.videoFileSize &&
        Number(storedThumbnail?.metadata?.size) === video.thumbnailFileSize
      ) {
        const uploaded = await videoRepository.markVideoUploaded(video.id, req.adminSession.admin_id);
        if (!uploaded) {
          return res.status(409).json({ message: 'The upload was already finalized or is no longer available.' });
        }
        return res.json({ video: uploaded, uploadComplete: true });
      }
    }

    let videoUpload;
    let thumbnailUpload;
    try {
      [videoUpload, thumbnailUpload] = await Promise.all([
        createStorageUploadIntent(video.id, video.videoObjectPath, video.videoMimeType),
        createStorageUploadIntent(video.id, video.thumbnailObjectPath, video.thumbnailMimeType),
      ]);
    } catch (error) {
      if (createdVideo) await videoRepository.deletePendingVideo(video.id, req.adminSession.admin_id);
      return res.status(502).json({ message: `Could not prepare the storage upload: ${error.message}` });
    }

    return res.status(201).json({
      videoId: video.id,
      videoUpload,
      thumbnailUpload,
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'A video already exists at this subject and title.' });
    }
    return next(error);
  }
}

async function completeUpload(req, res, next) {
  try {
    const video = await videoRepository.getVideoById(req.params.videoId);
    if (!video || video.createdBy !== req.adminSession.admin_id || video.uploadStatus !== 'pending') {
      return res.status(404).json({ message: 'The pending video upload was not found.' });
    }

    const [storedVideo, storedThumbnail] = await Promise.all([
      getStorageObject(video.bucketName, video.videoObjectPath),
      getStorageObject(video.bucketName, video.thumbnailObjectPath),
    ]);
    if (!storedVideo || !storedThumbnail) {
      return res.status(409).json({ message: 'The video and thumbnail must finish uploading before completion.' });
    }
    if (
      Number(storedVideo.metadata?.size) !== video.videoFileSize ||
      Number(storedThumbnail.metadata?.size) !== video.thumbnailFileSize
    ) {
      return res.status(409).json({ message: 'The uploaded file sizes do not match the selected files.' });
    }

    const uploaded = await videoRepository.markVideoUploaded(video.id, req.adminSession.admin_id);
    if (!uploaded) {
      return res.status(409).json({ message: 'The upload was already finalized or is no longer available.' });
    }
    return res.json({ video: uploaded });
  } catch (error) {
    return next(error);
  }
}

async function getAdminVideos(_req, res, next) {
  try {
    return res.json({ videos: await videoRepository.getAdminVideos() });
  } catch (error) {
    return next(error);
  }
}

async function getAdminVideoPreview(req, res, next) {
  try {
    const video = await videoRepository.getVideoById(req.params.videoId);
    if (!video || video.uploadStatus !== 'uploaded') {
      return res.status(404).json({ message: 'Uploaded video not found.' });
    }

    const { data, error } = await supabase.getClient().storage
      .from(video.bucketName)
      .createSignedUrl(video.videoObjectPath, 60 * 60);
    if (error) throw error;
    return res.json({ url: data.signedUrl, mimeType: video.videoMimeType });
  } catch (error) {
    return next(error);
  }
}

async function updateAdminVideo(req, res, next) {
  try {
    const existing = await videoRepository.getVideoById(req.params.videoId);
    if (!existing) return res.status(404).json({ message: 'Video not found.' });
    if (existing.uploadStatus !== 'uploaded') {
      return res.status(409).json({ message: 'Wait for the video upload to finish before editing it.' });
    }

    const parsed = parseVideoMetadata(req.body, existing.accessType || 'Paid');
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const video = await videoRepository.updateVideoMetadata(req.params.videoId, parsed.video);
    if (!video) return res.status(404).json({ message: 'Video not found.' });
    return res.json({ video });
  } catch (error) {
    return next(error);
  }
}

async function deleteAdminVideo(req, res, next) {
  try {
    const video = await videoRepository.getVideoById(req.params.videoId);
    if (!video) return res.status(404).json({ message: 'Video not found.' });

    const { error } = await supabase.getClient().storage
      .from(video.bucketName)
      .remove([video.videoObjectPath, video.thumbnailObjectPath]);
    if (error) throw error;

    const deletedVideoId = await videoRepository.deleteVideo(req.params.videoId);
    if (!deletedVideoId) return res.status(404).json({ message: 'Video not found.' });
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
}

async function getAppVideos(_req, res, next) {
  try {
    const videos = await videoRepository.getAppVideos();
    if (!videos.length) return res.json({ videos: [] });
    const { data: signedThumbnails, error } = await supabase.getClient().storage
      .from(VIDEO_BUCKET)
      .createSignedUrls(videos.map((video) => video.thumbnailObjectPath), 60 * 60);
    if (error) throw error;
    if (
      !Array.isArray(signedThumbnails) ||
      signedThumbnails.length !== videos.length ||
      signedThumbnails.some((thumbnail) => thumbnail.error || !thumbnail.signedUrl)
    ) {
      throw new Error('Could not create secure thumbnail links for the video library.');
    }

    return res.json({
      videos: videos.map((video, index) => ({
        id: video.id,
        subject: video.subject,
        accessType: video.accessType,
        title: video.videoTitle,
        instructor: video.instructor,
        description: video.description,
        durationSeconds: video.durationSeconds,
        thumbnailUrl: signedThumbnails[index].signedUrl,
        featuredVideo: video.featuredVideo,
        allowDownload: video.allowDownload,
        createdAt: video.createdAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

async function canReadVideo(userId, video) {
  if (video?.accessType === 'Free') return true;
  const entitlements = await feePlanRepository.getUserEntitlements(userId);
  return entitlements.some((entitlement) =>
    (entitlement.productIds || []).map(String).includes('video-library'),
  );
}

async function getAppVideoContent(req, res, next) {
  const download = req.query.download === 'true';
  try {
    const video = await videoRepository.getVideoById(req.params.videoId);
    if (
      !video ||
      video.uploadStatus !== 'uploaded' ||
      !video.showInCurriculum ||
      !['Published', 'Scheduled'].includes(video.publishingStatus) ||
      (video.publishingStatus === 'Scheduled' && Date.parse(video.scheduledAt) > Date.now())
    ) {
      return res.status(404).json({ message: 'Video not found.' });
    }
    if (!await canReadVideo(req.user.id, video)) {
      return res.status(403).json({ message: 'Upgrade access to watch these videos.' });
    }
    if (download && !video.allowDownload) {
      return res.status(403).json({ message: 'Downloading is disabled for this video.' });
    }

    const { data, error } = await supabase.getClient().storage
      .from(video.bucketName)
      .createSignedUrl(
        video.videoObjectPath,
        60 * 60,
        download ? { download: video.originalVideoFileName } : {},
      );
    if (error) throw error;
    return res.json({
      url: data.signedUrl,
      mimeType: video.videoMimeType,
      fileName: video.originalVideoFileName,
      allowDownload: video.allowDownload,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  parseUploadMetadata,
  samePendingVideo,
  getStorageEndpoint,
  createUploadIntent,
  completeUpload,
  getAdminVideos,
  parseVideoMetadata,
  getAdminVideoPreview,
  updateAdminVideo,
  deleteAdminVideo,
  getAppVideos,
  canReadVideo,
  getAppVideoContent,
};
