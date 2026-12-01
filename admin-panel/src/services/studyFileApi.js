import { Upload } from 'tus-js-client';

const ADMIN_SESSION_KEY = 'splenexa-question-bank-admin-session';
const FILES_ADMIN_ENDPOINT = '/api/study-files/admin';
const MAX_FILE_SIZE = 1024 * 1024 * 1024;

function getApiUrl() {
  if (import.meta.env.DEV) return '';
  const configuredUrl = import.meta.env.VITE_API_URL?.trim();
  const defaultUrl = 'https://r3wi4h0vwr.c35.airoapp.ai';
  const configuredLocalUrl = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i
    .test(configuredUrl || '');
  return (configuredLocalUrl ? defaultUrl : configuredUrl || defaultUrl).replace(/\/+$/, '');
}

function getAdminToken(window) {
  const token = window.sessionStorage.getItem(ADMIN_SESSION_KEY);
  if (!token) throw new Error('Admin sign-in is required to manage files.');
  return token;
}

async function request(path, { method = 'GET', body, window } = {}) {
  let response;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    response = await window.fetch(`${getApiUrl()}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${getAdminToken(window)}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
  } catch (error) {
    throw new Error(`Unable to reach the file API: ${error.message}`);
  } finally {
    window.clearTimeout(timeout);
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`File API returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) throw new Error(payload.message || `File API request failed (HTTP ${response.status}).`);
  return payload;
}

export async function loadAdminStudyFiles(window) {
  const result = await request(FILES_ADMIN_ENDPOINT, { window });
  if (!result || !Array.isArray(result.files)) {
    throw new Error('The File Management API returned invalid file data.');
  }
  return result.files;
}

export async function loadAdminStudyFileForEditor(fileId, window) {
  const result = await request(
    `${FILES_ADMIN_ENDPOINT}/${encodeURIComponent(fileId)}/editor`,
    { window },
  );
  if (!result?.file || typeof result.file.id !== 'string') {
    throw new Error('The File Management API returned invalid file details.');
  }
  return result;
}

export async function uploadToStorage(file, intent, onProgress) {
  if (
    !intent ||
    typeof intent.fileId !== 'string' ||
    typeof intent.uploadToken !== 'string' ||
    typeof intent.endpoint !== 'string' ||
    typeof intent.bucketName !== 'string' ||
    typeof intent.objectPath !== 'string'
  ) {
    throw new Error('The File Management API returned invalid upload details.');
  }

  await new Promise((resolve, reject) => {
    const upload = new Upload(file, {
      endpoint: intent.endpoint,
      headers: { 'x-signature': intent.uploadToken },
      metadata: {
        bucketName: intent.bucketName,
        objectName: intent.objectPath,
        contentType: intent.mimeType || file.type,
        cacheControl: '3600',
      },
      chunkSize: 6 * 1024 * 1024,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      onProgress(bytesUploaded, bytesTotal) {
        onProgress?.(bytesUploaded, bytesTotal);
      },
      onError(error) {
        reject(new Error(`File upload failed: ${error.message}`));
      },
      onSuccess() {
        resolve();
      },
    });

    upload.findPreviousUploads()
      .then((previousUploads) => {
        if (previousUploads.length) upload.resumeFromPreviousUpload(previousUploads[0]);
        upload.start();
      })
      .catch(reject);
  });
}

export async function uploadAdminStudyFile(file, metadata, window, onProgress) {
  if (!file || file.size < 1 || file.size > MAX_FILE_SIZE) {
    throw new Error('Select a file no larger than 1 GB.');
  }
  const intent = await request(`${FILES_ADMIN_ENDPOINT}/upload-intent`, {
    method: 'POST',
    body: {
      ...metadata,
      fileName: file.name,
      mimeType: file.type,
      fileSize: file.size,
    },
    window,
  });
  if (intent?.uploadComplete === true) return { file: intent.file };
  await uploadToStorage(file, intent, onProgress);
  return request(`${FILES_ADMIN_ENDPOINT}/${encodeURIComponent(intent.fileId)}/complete`, {
    method: 'POST',
    body: {},
    window,
  });
}

export async function deleteAdminStudyFile(fileId, window) {
  return request(`${FILES_ADMIN_ENDPOINT}/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    window,
  });
}

export async function saveAdminStudyFile(fileId, replacement, metadata, existingFile, window, onProgress) {
  if (replacement && (replacement.size < 1 || replacement.size > MAX_FILE_SIZE)) {
    throw new Error('Select a replacement file no larger than 1 GB.');
  }
  const body = {
    ...metadata,
    fileName: replacement?.name || existingFile.originalFileName,
    mimeType: replacement?.type || existingFile.mimeType,
    fileSize: replacement?.size || existingFile.fileSize,
  };
  if (!replacement) {
    return request(`${FILES_ADMIN_ENDPOINT}/${encodeURIComponent(fileId)}`, {
      method: 'PATCH',
      body,
      window,
    });
  }

  const intent = await request(`${FILES_ADMIN_ENDPOINT}/${encodeURIComponent(fileId)}/edit-upload-intent`, {
    method: 'POST',
    body,
    window,
  });
  await uploadToStorage(replacement, intent, onProgress);
  return request(`${FILES_ADMIN_ENDPOINT}/${encodeURIComponent(fileId)}/edit-complete`, {
    method: 'POST',
    body,
    window,
  });
}
