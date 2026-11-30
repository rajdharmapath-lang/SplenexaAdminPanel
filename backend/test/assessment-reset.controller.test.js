const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const userRepository = require('../src/db/user.repository');
const assessmentResetRepository = require('../src/db/assessment-reset.repository');
const questionBankRepository = require('../src/db/question-bank.repository');
const userController = require('../src/controllers/user.controller');

function createResponse() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('admin can reset a valid scheduled assessment for an app user', async () => {
  const userId = 'c0a80123-4567-489a-9abc-123456789abc';
  mock.method(userRepository, 'getUserById', async () => ({ id: userId }));
  mock.method(questionBankRepository, 'getTestSchedule', async () => ({
    id: 'test-1',
    startDateTimeEnabled: true,
    startAt: '2026-11-30T09:00:00.000Z',
    endDateTimeEnabled: false,
    endAt: null,
  }));
  const reset = mock.method(assessmentResetRepository, 'createAssessmentReset', async () => ({}));
  const response = createResponse();

  try {
    await userController.resetAdminAppUserAssessment({
      params: { userId },
      body: { assessmentId: 'test-1' },
    }, response, (error) => { throw error; });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, { reset: true, assessmentId: 'test-1' });
    assert.deepEqual(reset.mock.calls[0].arguments, [userId, 'test-1']);
  } finally {
    mock.restoreAll();
  }
});

test('admin cannot reset an assessment without a schedule', async () => {
  const userId = 'c0a80123-4567-489a-9abc-123456789abc';
  mock.method(userRepository, 'getUserById', async () => ({ id: userId }));
  mock.method(questionBankRepository, 'getTestSchedule', async () => ({
    id: 'test-1',
    startDateTimeEnabled: false,
    startAt: null,
    endDateTimeEnabled: false,
    endAt: null,
  }));
  const reset = mock.method(assessmentResetRepository, 'createAssessmentReset', async () => ({}));
  const response = createResponse();

  try {
    await userController.resetAdminAppUserAssessment({
      params: { userId },
      body: { assessmentId: 'test-1' },
    }, response, (error) => { throw error; });
    assert.equal(response.statusCode, 400);
    assert.equal(reset.mock.callCount(), 0);
  } finally {
    mock.restoreAll();
  }
});

test('app can consume only its own pending assessment reset', async () => {
  const consume = mock.method(assessmentResetRepository, 'consumeAssessmentReset', async () => true);
  const response = createResponse();

  try {
    await userController.consumeAssessmentReset({
      user: { id: 'user-1' },
      params: { assessmentId: 'test-1' },
    }, response, (error) => { throw error; });
    assert.deepEqual(consume.mock.calls[0].arguments, ['user-1', 'test-1']);
    assert.deepEqual(response.body, { consumed: true });
  } finally {
    mock.restoreAll();
  }
});
