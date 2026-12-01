const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const feePlanRepository = require('../src/db/fee-plan.repository');
const {
  parseUploadMetadata,
  parseAdminFileUpdate,
  getStorageEndpoint,
  samePendingUpload,
  canReadFile,
} = require('../src/controllers/study-file.controller');

function uploadBody(overrides = {}) {
  return {
    areaType: 'pdf',
    subject: 'Neurology',
    materialTitle: 'Revision Notes.pdf',
    fileName: 'revision-notes.pdf',
    mimeType: 'application/pdf',
    fileSize: 1024,
    publishingStatus: 'Published',
    scheduledAt: null,
    allowDownload: true,
    ...overrides,
  };
}

test('getStorageEndpoint uses Supabase signed resumable upload endpoint', () => {
  const previousUrl = process.env.SUPABASE_URL;
  process.env.SUPABASE_URL = 'https://project-ref.supabase.co';

  try {
    assert.equal(
      getStorageEndpoint(),
      'https://project-ref.storage.supabase.co/storage/v1/upload/resumable/sign',
    );
  } finally {
    if (previousUrl === undefined) {
      delete process.env.SUPABASE_URL;
    } else {
      process.env.SUPABASE_URL = previousUrl;
    }
  }
});

test('parseUploadMetadata builds a subject-folder path and strips a duplicate title extension', () => {
  const parsed = parseUploadMetadata(uploadBody(), 'admin-1');

  assert.equal(parsed.error, undefined);
  assert.equal(parsed.file.bucketName, 'PDF');
  assert.equal(parsed.file.objectPath, 'Neurology/Revision Notes.pdf');
  assert.equal(parsed.file.fileSize, 1024);
});

test('parseUploadMetadata allows PDF uploads in the Image Bank bucket', () => {
  const parsed = parseUploadMetadata(uploadBody({
    areaType: 'image_bank',
    subject: 'Anatomy',
    materialTitle: 'Image Atlas',
  }), 'admin-1');

  assert.equal(parsed.error, undefined);
  assert.equal(parsed.file.bucketName, 'Image Bank');
  assert.equal(parsed.file.objectPath, 'Anatomy/Image Atlas.pdf');
  assert.equal(parsed.file.mimeType, 'application/pdf');
});

test('parseAdminFileUpdate recalculates the storage path from edited subject and title', () => {
  const existing = parseUploadMetadata(uploadBody(), 'admin-1').file;
  const result = parseAdminFileUpdate(existing, {
    ...uploadBody(),
    subject: 'Pathology',
    materialTitle: 'Updated Notes',
  }, 'admin-1');

  assert.equal(result.error, undefined);
  assert.equal(result.file.objectPath, 'Pathology/Updated Notes.pdf');
  assert.equal(result.file.bucketName, 'PDF');
});

test('parseUploadMetadata accepts the 1 GB limit and sanitizes path separators', () => {
  const parsed = parseUploadMetadata(uploadBody({
    subject: 'Neuro/Anatomy',
    materialTitle: 'Rapid\\Review',
    fileSize: 1024 * 1024 * 1024,
  }), 'admin-1');

  assert.equal(parsed.error, undefined);
  assert.equal(parsed.file.objectPath, 'Neuro_Anatomy/Rapid_Review.pdf');
});

test('parseUploadMetadata rejects files larger than 1 GB', () => {
  const parsed = parseUploadMetadata(uploadBody({ fileSize: 1024 * 1024 * 1024 + 1 }), 'admin-1');

  assert.equal(parsed.error, 'Choose a supported file no larger than 1 GB.');
});

test('parseUploadMetadata rejects extensions that do not match MIME type', () => {
  const parsed = parseUploadMetadata(uploadBody({
    areaType: 'image_bank',
    fileName: 'scan.png',
    mimeType: 'image/jpeg',
  }), 'admin-1');

  assert.equal(parsed.error, 'The file extension must match its selected file type.');
});

test('parseUploadMetadata requires future dates for scheduled files', () => {
  const parsed = parseUploadMetadata(uploadBody({
    publishingStatus: 'Scheduled',
    scheduledAt: '2020-01-01T00:00:00.000Z',
  }), 'admin-1');

  assert.equal(parsed.error, 'Choose a future publication date and time.');
});

test('samePendingUpload only resumes when the original metadata still matches', () => {
  const original = parseUploadMetadata(uploadBody(), 'admin-1').file;
  const unchanged = parseUploadMetadata(uploadBody(), 'admin-1').file;
  const changed = parseUploadMetadata(uploadBody({ allowDownload: false }), 'admin-1').file;

  assert.equal(samePendingUpload(original, unchanged), true);
  assert.equal(samePendingUpload(original, changed), false);
});

test('study files require an entitlement in non-production', async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const getEntitlements = mock.method(feePlanRepository, 'getUserEntitlements', async () => []);
  process.env.NODE_ENV = 'development';

  try {
    assert.equal(await canReadFile('user-1', { areaType: 'pdf' }), false);
    assert.equal(getEntitlements.mock.callCount(), 1);
  } finally {
    mock.restoreAll();
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});

test('study files still require an entitlement in production', async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  mock.method(feePlanRepository, 'getUserEntitlements', async () => [
    { productIds: ['pdf-library'] },
  ]);
  process.env.NODE_ENV = 'production';

  try {
    assert.equal(await canReadFile('user-1', { areaType: 'pdf' }), true);
    assert.equal(await canReadFile('user-1', { areaType: 'image_bank' }), false);
  } finally {
    mock.restoreAll();
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});
