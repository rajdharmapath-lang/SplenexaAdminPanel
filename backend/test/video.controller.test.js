const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const videoRepository = require('../src/db/video.repository');
const feePlanRepository = require('../src/db/fee-plan.repository');
const supabase = require('../src/db/supabase');
const {
  parseUploadMetadata,
  samePendingVideo,
  canReadVideo,
  createUploadIntent,
  completeUpload,
  getAppVideos,
} = require('../src/controllers/video.controller');

function uploadBody(overrides = {}) {
  return {
    subject: 'Anatomy',
    videoTitle: 'Cardiovascular System - Part 1',
    videoFileName: 'lesson.mp4',
    videoMimeType: 'video/mp4',
    videoFileSize: 1024,
    thumbnailFileName: 'thumbnail.jpg',
    thumbnailMimeType: 'image/jpeg',
    thumbnailFileSize: 256,
    durationSeconds: 120,
    publishingStatus: 'Published',
    scheduledAt: null,
    ...overrides,
  };
}

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('parseUploadMetadata uses separate subject-based video and thumbnail folders', () => {
  const parsed = parseUploadMetadata(uploadBody(), 'admin-1');

  assert.equal(parsed.error, undefined);
  assert.equal(parsed.video.bucketName, 'Video');
  assert.equal(parsed.video.videoObjectPath, 'videos/Anatomy/Cardiovascular System - Part 1.mp4');
  assert.equal(parsed.video.thumbnailObjectPath, 'thumbnails/Anatomy/Cardiovascular System - Part 1.jpg');
  assert.equal(parsed.video.showInCurriculum, true);
  assert.equal(parsed.video.allowDownload, false);
  assert.equal(parsed.video.durationSeconds, 120);
});

test('parseUploadMetadata sanitizes subject and title for storage paths', () => {
  const parsed = parseUploadMetadata(uploadBody({
    subject: 'Anatomy/Embryology',
    videoTitle: 'Heart: Structure',
    thumbnailFileName: 'cover.png',
    thumbnailMimeType: 'image/png',
  }), 'admin-1');

  assert.equal(parsed.error, undefined);
  assert.equal(parsed.video.videoObjectPath, 'videos/Anatomy_Embryology/Heart_ Structure.mp4');
  assert.equal(parsed.video.thumbnailObjectPath, 'thumbnails/Anatomy_Embryology/Heart_ Structure.png');
});

test('parseUploadMetadata enforces video and thumbnail size limits', () => {
  assert.match(
    parseUploadMetadata(uploadBody({ videoFileSize: 10 * 1024 * 1024 * 1024 + 1 }), 'admin-1').error,
    /no larger than 10 GB/,
  );
  assert.match(
    parseUploadMetadata(uploadBody({ thumbnailFileSize: 10 * 1024 * 1024 + 1 }), 'admin-1').error,
    /no larger than 10 MB/,
  );
});

test('parseUploadMetadata accepts videos up to 10 GB and 2 hours', () => {
  const parsed = parseUploadMetadata(uploadBody({
    videoFileSize: 10 * 1024 * 1024 * 1024,
    durationSeconds: 7200,
  }), 'admin-1');

  assert.equal(parsed.error, undefined);
  assert.equal(parsed.video.durationSeconds, 7200);
});

test('parseUploadMetadata rejects videos longer than 2 hours or without duration metadata', () => {
  assert.match(
    parseUploadMetadata(uploadBody({ durationSeconds: 7201 }), 'admin-1').error,
    /no longer than 2 hours/,
  );
  assert.match(
    parseUploadMetadata(uploadBody({ durationSeconds: null }), 'admin-1').error,
    /duration to load/,
  );
});

test('parseUploadMetadata rejects MIME types that do not match file extensions', () => {
  assert.match(
    parseUploadMetadata(uploadBody({ videoFileName: 'lesson.mov' }), 'admin-1').error,
    /video extension must match/,
  );
  assert.match(
    parseUploadMetadata(uploadBody({ thumbnailFileName: 'cover.png' }), 'admin-1').error,
    /thumbnail extension must match/,
  );
});

test('parseUploadMetadata requires future dates only for scheduled videos', () => {
  assert.match(
    parseUploadMetadata(uploadBody({
      publishingStatus: 'Scheduled',
      scheduledAt: '2020-01-01T00:00:00.000Z',
    }), 'admin-1').error,
    /future publication date/,
  );
  assert.match(
    parseUploadMetadata(uploadBody({
      publishingStatus: 'Published',
      scheduledAt: '2027-01-01T00:00:00.000Z',
    }), 'admin-1').error,
    /only valid for scheduled videos/,
  );
});

test('samePendingVideo only accepts a retry with matching upload metadata', () => {
  const original = parseUploadMetadata(uploadBody(), 'admin-1').video;
  const unchanged = parseUploadMetadata(uploadBody(), 'admin-1').video;
  const changed = parseUploadMetadata(uploadBody({ showInCurriculum: false }), 'admin-1').video;

  assert.equal(samePendingVideo(original, unchanged), true);
  assert.equal(samePendingVideo(original, changed), false);
});

test('createUploadIntent stores metadata and returns separate signed paths', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  process.env.SUPABASE_URL = 'https://project-ref.supabase.co';
  const createdVideo = [];
  mock.method(videoRepository, 'createVideo', async (video) => {
    createdVideo.push(video);
    return { id: 'video-1', ...video };
  });
  mock.method(supabase, 'getClient', () => ({
    storage: {
      from(bucketName) {
        assert.equal(bucketName, 'Video');
        return {
          createSignedUploadUrl: async (path, options) => ({
            data: { token: `token:${path}`, options },
            error: null,
          }),
        };
      },
    },
  }));
  const res = response();

  try {
    await createUploadIntent({
      body: uploadBody(),
      adminSession: { admin_id: 'admin-1' },
    }, res, (error) => { throw error; });

    assert.equal(res.statusCode, 201);
    assert.equal(createdVideo.length, 1);
    assert.equal(res.body.videoUpload.objectPath, 'videos/Anatomy/Cardiovascular System - Part 1.mp4');
    assert.equal(res.body.thumbnailUpload.objectPath, 'thumbnails/Anatomy/Cardiovascular System - Part 1.jpg');
    assert.equal(res.body.videoUpload.uploadToken, 'token:videos/Anatomy/Cardiovascular System - Part 1.mp4');
    assert.equal(res.body.thumbnailUpload.uploadToken, 'token:thumbnails/Anatomy/Cardiovascular System - Part 1.jpg');
  } finally {
    mock.restoreAll();
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
  }
});

test('completeUpload marks a video uploaded only after both files are in storage', async () => {
  const videoData = {
    id: 'video-1',
    ...parseUploadMetadata(uploadBody(), 'admin-1').video,
    uploadStatus: 'pending',
  };
  mock.method(videoRepository, 'getVideoById', async () => videoData);
  mock.method(videoRepository, 'markVideoUploaded', async () => ({
    ...videoData,
    uploadStatus: 'uploaded',
  }));
  mock.method(supabase, 'getClient', () => ({
    storage: {
      from: () => ({
        list: async (_folder, { search }) => ({
          data: [{
            name: search,
            metadata: { size: search.endsWith('.mp4') ? 1024 : 256 },
          }],
          error: null,
        }),
      }),
    },
  }));
  const res = response();

  try {
    await completeUpload({
      params: { videoId: 'video-1' },
      adminSession: { admin_id: 'admin-1' },
    }, res, (error) => { throw error; });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.video.uploadStatus, 'uploaded');
  } finally {
    mock.restoreAll();
  }
});

test('getAppVideos returns signed thumbnail URLs with subject metadata', async () => {
  const appVideo = {
    id: 'video-1',
    subject: 'Anatomy',
    videoTitle: 'Cardiovascular System - Part 1',
    instructor: 'Dr. Splenexa',
    description: 'Introduction',
    bucketName: 'Video',
    thumbnailObjectPath: 'thumbnails/Anatomy/Cardiovascular System - Part 1.jpg',
    durationSeconds: 120,
    featuredVideo: false,
    allowDownload: false,
    createdAt: '2026-12-01T00:00:00.000Z',
  };
  mock.method(videoRepository, 'getAppVideos', async () => [appVideo]);
  mock.method(supabase, 'getClient', () => ({
    storage: {
      from: () => ({
        createSignedUrls: async (paths) => ({
          data: paths.map((path) => ({
            path,
            signedUrl: `https://storage.example/${encodeURIComponent(path)}`,
            error: null,
          })),
          error: null,
        }),
      }),
    },
  }));
  const res = response();

  try {
    await getAppVideos({}, res, (error) => { throw error; });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.videos[0].id, 'video-1');
    assert.equal(res.body.videos[0].subject, 'Anatomy');
    assert.match(res.body.videos[0].thumbnailUrl, /thumbnails%2FAnatomy/);
  } finally {
    mock.restoreAll();
  }
});

test('video playback requires the video-library entitlement', async () => {
  const getEntitlements = mock.method(feePlanRepository, 'getUserEntitlements', async () => [
    { productIds: ['pdf-library'] },
    { productIds: ['video-library'] },
  ]);

  try {
    assert.equal(await canReadVideo('user-1'), true);
    assert.equal(getEntitlements.mock.callCount(), 1);
    getEntitlements.mock.mockImplementation(async () => [{ productIds: ['pdf-library'] }]);
    assert.equal(await canReadVideo('user-2'), false);
  } finally {
    mock.restoreAll();
  }
});
