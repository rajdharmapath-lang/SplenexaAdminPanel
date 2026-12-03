import { uploadToStorage } from './studyFileApi';

const ADMIN_SESSION_KEY = 'splenexa-question-bank-admin-session';
const VIDEOS_ADMIN_ENDPOINT = '/api/videos/admin';
const MAX_VIDEO_SIZE = 10 * 1024 * 1024 * 1024;
const MAX_THUMBNAIL_SIZE = 10 * 1024 * 1024;
const VIDEO_MIME_BY_EXTENSION = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
  mkv: 'video/x-matroska',
};
const THUMBNAIL_MIME_BY_EXTENSION = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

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
  if (!token) throw new Error('Admin sign-in is required to manage videos.');
  return token;
}

async function request(path, { method = 'GET', body, window } = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30000);
  let response;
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
    throw new Error(`Unable to reach the Video API: ${error.message}`);
  } finally {
    window.clearTimeout(timeout);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Video API returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    throw new Error(payload.message || `Video API request failed (HTTP ${response.status}).`);
  }
  return payload;
}

export async function loadAdminVideos(window) {
  const result = await request(VIDEOS_ADMIN_ENDPOINT, { window });
  if (
    !result ||
    !Array.isArray(result.videos) ||
    result.videos.some((video) =>
      typeof video.id !== 'string' ||
      typeof video.videoTitle !== 'string' ||
      typeof video.subject !== 'string',
    )
  ) {
    throw new Error('The Video Management API returned invalid video data.');
  }
  return result.videos;
}

export async function getAdminVideoPreview(videoId, window) {
  const result = await request(
    `${VIDEOS_ADMIN_ENDPOINT}/${encodeURIComponent(videoId)}/preview`,
    { window },
  );
  if (
    !result ||
    typeof result.url !== 'string' ||
    typeof result.mimeType !== 'string'
  ) {
    throw new Error('The Video Management API returned invalid preview data.');
  }
  return result;
}

export async function updateAdminVideo(videoId, metadata, window) {
  const result = await request(
    `${VIDEOS_ADMIN_ENDPOINT}/${encodeURIComponent(videoId)}`,
    { method: 'PATCH', body: metadata, window },
  );
  if (!result?.video || result.video.id !== videoId) {
    throw new Error('The Video Management API did not confirm the video update.');
  }
  return result.video;
}

export async function deleteAdminVideo(videoId, window) {
  return request(
    `${VIDEOS_ADMIN_ENDPOINT}/${encodeURIComponent(videoId)}`,
    { method: 'DELETE', window },
  );
}

export async function uploadAdminVideo(videoFile, thumbnailFile, metadata, window, onProgress) {
  if (!videoFile || videoFile.size < 1 || videoFile.size > MAX_VIDEO_SIZE) {
    throw new Error('Select a video no larger than 10 GB.');
  }
  if (!thumbnailFile || thumbnailFile.size < 1 || thumbnailFile.size > MAX_THUMBNAIL_SIZE) {
    throw new Error('Select a thumbnail no larger than 10 MB.');
  }
  const videoExtension = videoFile.name.split('.').pop()?.toLowerCase();
  const thumbnailExtension = thumbnailFile.name.split('.').pop()?.toLowerCase();
  const expectedVideoMimeType = VIDEO_MIME_BY_EXTENSION[videoExtension];
  const expectedThumbnailMimeType = THUMBNAIL_MIME_BY_EXTENSION[thumbnailExtension];
  const reportedVideoMimeType = videoFile.type.toLowerCase();
  const reportedThumbnailMimeType = thumbnailFile.type.toLowerCase();
  const videoMimeType = !reportedVideoMimeType || reportedVideoMimeType === 'application/octet-stream'
    ? expectedVideoMimeType
    : reportedVideoMimeType;
  const thumbnailMimeType = !reportedThumbnailMimeType || reportedThumbnailMimeType === 'application/octet-stream'
    ? expectedThumbnailMimeType
    : reportedThumbnailMimeType;
  if (!expectedVideoMimeType || videoMimeType !== expectedVideoMimeType) {
    throw new Error('Choose an MP4, MOV, AVI, or MKV video.');
  }
  if (!expectedThumbnailMimeType || thumbnailMimeType !== expectedThumbnailMimeType) {
    throw new Error('Choose a JPG or PNG thumbnail.');
  }

  const intent = await request(`${VIDEOS_ADMIN_ENDPOINT}/upload-intent`, {
    method: 'POST',
    body: {
      ...metadata,
      videoFileName: videoFile.name,
      videoMimeType,
      videoFileSize: videoFile.size,
      thumbnailFileName: thumbnailFile.name,
      thumbnailMimeType,
      thumbnailFileSize: thumbnailFile.size,
    },
    window,
  });
  if (intent?.uploadComplete === true) {
    if (!intent.video || typeof intent.video.id !== 'string') {
      throw new Error('The Video API did not confirm the uploaded video.');
    }
    return { video: intent.video };
  }
  if (
    typeof intent?.videoId !== 'string' ||
    !intent.videoUpload ||
    !intent.thumbnailUpload
  ) {
    throw new Error('The Video API returned invalid upload details.');
  }

  const combinedSize = videoFile.size + thumbnailFile.size;
  let uploadedVideoBytes = 0;
  let uploadedThumbnailBytes = 0;
  const updateProgress = (phase) => {
    onProgress?.(
      uploadedVideoBytes + uploadedThumbnailBytes,
      combinedSize,
      phase,
    );
  };

  await uploadToStorage(videoFile, intent.videoUpload, (uploaded) => {
    uploadedVideoBytes = uploaded;
    updateProgress('Uploading video');
  });
  uploadedVideoBytes = videoFile.size;
  updateProgress('Uploading thumbnail');

  await uploadToStorage(thumbnailFile, intent.thumbnailUpload, (uploaded) => {
    uploadedThumbnailBytes = uploaded;
    updateProgress('Uploading thumbnail');
  });
  uploadedThumbnailBytes = thumbnailFile.size;
  updateProgress('Finalizing upload');

  const result = await request(
    `${VIDEOS_ADMIN_ENDPOINT}/${encodeURIComponent(intent.videoId)}/complete`,
    {
      method: 'POST',
      body: {},
      window,
    },
  );
  if (!result?.video || result.video.id !== intent.videoId) {
    throw new Error('The Video API did not confirm the completed upload.');
  }
  return result;
}
