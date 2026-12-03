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
  parseVideoMetadata,
  getAdminVideoPreview,
  updateAdminVideo,
  deleteAdminVideo,
  getAppVideos,
} = require('../src/controllers/video.controller');

function uploadBody(overrides = {}) {
  return {
    subject: 'Anatomy',
    videoTitle: 'Cardiovascular System - Part 1',
    accessType: 'Paid',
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

function videoMetadata(overrides = {}) {
  return {
    subject: 'Anatomy',
    videoTitle: 'Cardiovascular System - Part 1',
    accessType: 'Paid',
    instructor: 'Dr. Splenexa',
    description: 'Introduction to cardiovascular anatomy.',
    durationSeconds: 120,
    publishingStatus: 'Published',
    scheduledAt: null,
    allowDownload: false,
    showInCurriculum: true,
    featuredVideo: false,
    enableComments: false,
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
  assert.equal(parsed.video.accessType, 'Paid');
  assert.equal(parsed.video.videoObjectPath, 'videos/Anatomy/Cardiovascular System - Part 1.mp4');
  assert.equal(parsed.video.thumbnailObjectPath, 'thumbnails/Anatomy/Cardiovascular System - Part 1.jpg');
  assert.equal(parsed.video.showInCurriculum, true);
  assert.equal(parsed.video.allowDownload, false);
  assert.equal(parsed.video.durationSeconds, 120);
});

test('video metadata accepts Free access and rejects unsupported access types', () => {
  const freeVideo = parseUploadMetadata(uploadBody({ accessType: 'Free' }), 'admin-1');
  const invalidVideo = parseUploadMetadata(uploadBody({ accessType: 'Trial' }), 'admin-1');

  assert.equal(freeVideo.video.accessType, 'Free');
  assert.equal(invalidVideo.error, 'Choose whether this video is Paid or Free.');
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
  const changedAccess = parseUploadMetadata(uploadBody({ accessType: 'Free' }), 'admin-1').video;

  assert.equal(samePendingVideo(original, unchanged), true);
  assert.equal(samePendingVideo(original, changed), false);
  assert.equal(samePendingVideo(original, changedAccess), false);
});

test('parseVideoMetadata validates editable metadata and future scheduled dates', () => {
  const parsed = parseVideoMetadata(videoMetadata());
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.video.subject, 'Anatomy');
  assert.equal(parsed.video.accessType, 'Paid');
  assert.equal(parsed.video.durationSeconds, 120);

  assert.match(
    parseVideoMetadata(videoMetadata({
      publishingStatus: 'Scheduled',
      scheduledAt: new Date(Date.now() - 60_000).toISOString(),
    })).error,
    /future publication date/,
  );
  assert.match(
    parseVideoMetadata(videoMetadata({ showInCurriculum: 'true' })).error,
    /valid video settings/,
  );
  assert.equal(
    parseVideoMetadata(videoMetadata({ accessType: undefined }), 'Free').video.accessType,
    'Free',
  );
  assert.match(
    parseVideoMetadata(videoMetadata({ accessType: 'Trial' })).error,
    /Paid or Free/,
  );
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

test('admin video preview returns a signed URL only for uploaded videos', async () => {
  mock.method(videoRepository, 'getVideoById', async () => ({
    id: 'video-1',
    uploadStatus: 'uploaded',
    bucketName: 'Video',
    videoObjectPath: 'videos/Anatomy/lesson.mp4',
    videoMimeType: 'video/mp4',
  }));
  mock.method(supabase, 'getClient', () => ({
    storage: {
      from: (bucketName) => {
        assert.equal(bucketName, 'Video');
        return {
          createSignedUrl: async (path, expiresIn) => {
            assert.equal(path, 'videos/Anatomy/lesson.mp4');
            assert.equal(expiresIn, 60 * 60);
            return { data: { signedUrl: 'https://storage.example/lesson.mp4' }, error: null };
          },
        };
      },
    },
  }));
  const res = response();

  try {
    await getAdminVideoPreview({ params: { videoId: 'video-1' } }, res, (error) => { throw error; });
    assert.equal(res.body.url, 'https://storage.example/lesson.mp4');
    assert.equal(res.body.mimeType, 'video/mp4');
  } finally {
    mock.restoreAll();
  }
});

test('admin video metadata update persists access type for uploaded videos', async () => {
  const metadata = videoMetadata({ videoTitle: 'Updated Title', accessType: 'Free' });
  let savedMetadata;
  mock.method(videoRepository, 'getVideoById', async () => ({
    id: 'video-1',
    uploadStatus: 'uploaded',
    accessType: 'Paid',
  }));
  mock.method(videoRepository, 'updateVideoMetadata', async (videoId, requested) => {
    assert.equal(videoId, 'video-1');
    savedMetadata = requested;
    return { id: videoId, ...requested };
  });
  const res = response();

  try {
    await updateAdminVideo({
      params: { videoId: 'video-1' },
      body: metadata,
    }, res, (error) => { throw error; });
    assert.equal(res.body.video.videoTitle, 'Updated Title');
    assert.equal(savedMetadata.videoTitle, 'Updated Title');
    assert.equal(savedMetadata.accessType, 'Free');
  } finally {
    mock.restoreAll();
  }
});

test('admin video deletion removes its video and thumbnail from storage before deleting metadata', async () => {
  const removedPaths = [];
  let deletedVideoId;
  mock.method(videoRepository, 'getVideoById', async () => ({
    id: 'video-1',
    bucketName: 'Video',
    videoObjectPath: 'videos/Anatomy/lesson.mp4',
    thumbnailObjectPath: 'thumbnails/Anatomy/lesson.jpg',
  }));
  mock.method(supabase, 'getClient', () => ({
    storage: {
      from: (bucketName) => {
        assert.equal(bucketName, 'Video');
        return {
          remove: async (paths) => {
            removedPaths.push(...paths);
            return { data: paths, error: null };
          },
        };
      },
    },
  }));
  mock.method(videoRepository, 'deleteVideo', async (videoId) => {
    deletedVideoId = videoId;
    return videoId;
  });
  const res = response();

  try {
    await deleteAdminVideo({ params: { videoId: 'video-1' } }, res, (error) => { throw error; });
    assert.deepEqual(removedPaths, [
      'videos/Anatomy/lesson.mp4',
      'thumbnails/Anatomy/lesson.jpg',
    ]);
    assert.equal(deletedVideoId, 'video-1');
    assert.equal(res.body.success, true);
  } finally {
    mock.restoreAll();
  }
});

test('getAppVideos returns signed thumbnail URLs with subject metadata', async () => {
  const appVideo = {
    id: 'video-1',
    subject: 'Anatomy',
    accessType: 'Free',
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
    assert.equal(res.body.videos[0].accessType, 'Free');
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
    assert.equal(await canReadVideo('user-3', { accessType: 'Free' }), true);
    assert.equal(getEntitlements.mock.callCount(), 2);
  } finally {
    mock.restoreAll();
  }
});
