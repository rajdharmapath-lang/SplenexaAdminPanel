const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const feePlanRepository = require('../src/db/fee-plan.repository');
const questionBankRepository = require('../src/db/question-bank.repository');
const assessmentResultRepository = require('../src/db/assessment-result.repository');
const {
  calculateAssessmentResult,
  toLeaderboardResponse,
  submitAssessmentResult,
  getAssessmentLeaderboard,
} = require('../src/controllers/assessment-result.controller');

function createResponse() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('assessment leaderboard scoring includes unanswered questions in total marks', () => {
  const result = calculateAssessmentResult(
    {
      marksEnabled: true,
      marksPerQuestion: 2,
      negativeMarkingEnabled: true,
      negativeMarking: 0.5,
    },
    [
      { id: 'q1', options: ['A', 'B'], answer: 0 },
      { id: 'q2', options: ['A', 'B'], answer: 1 },
      { id: 'q3', options: ['A', 'B'], answer: 0 },
    ],
    [
      { questionId: 'q1', selectedAnswerIndex: 0 },
      { questionId: 'q2', selectedAnswerIndex: 0 },
      { questionId: 'q3', selectedAnswerIndex: null },
    ],
    125,
  );

  assert.deepEqual(result, {
    score: 1.5,
    total_marks: 6,
    percentage: 25,
    correct: 1,
    incorrect: 1,
    unscored: 0,
    unanswered: 1,
    time_spent_seconds: 125,
    accuracy: 50,
  });
});

test('assessment leaderboard rejects answers for a different question set', () => {
  assert.throws(
    () => calculateAssessmentResult(
      { marksEnabled: false, negativeMarkingEnabled: false },
      [{ id: 'q1', options: ['A', 'B'], answer: 0 }],
      [{ questionId: 'q2', selectedAnswerIndex: 1 }],
      20,
    ),
    /do not match this assessment/,
  );
});

test('leaderboard response exposes display data without user IDs', () => {
  assert.deepEqual(
    toLeaderboardResponse([
      {
        userId: 'private-user-id',
        name: 'Student One',
        score: 10,
        total: 10,
        percent: 100,
        rank: 1,
      },
    ], 'private-user-id'),
    {
      rank: 1,
      leaderboard: [{
        name: 'Student One',
        score: 10,
        total: 10,
        percent: 100,
        rank: 1,
      }],
    },
  );
});

test('scheduled result submission scores answers and returns the global leaderboard', async () => {
  const assessment = {
    id: 'assessment-1',
    productId: 'product-1',
    subjectId: 'subject-1',
    questionSelectionEnabled: false,
    marksEnabled: true,
    marksPerQuestion: 2,
    negativeMarkingEnabled: false,
    negativeMarking: 0,
    startDateTimeEnabled: true,
    startAt: new Date(Date.now() - 60000).toISOString(),
    endDateTimeEnabled: false,
    isPublished: true,
  };
  const leaderboardRows = [{
    userId: 'user-1',
    name: 'Student One',
    score: 2,
    total: 2,
    percent: 100,
    rank: 1,
  }];
  let submittedResult;
  mock.method(questionBankRepository, 'getCatalog', async () => ({
    products: [{ id: 'product-1', accessType: 'Paid', isActive: true }],
    subjects: [{ id: 'subject-1', name: 'Anatomy' }],
    questions: [{
      id: 'question-1',
      productId: 'product-1',
      subject: 'Anatomy',
      status: 'Active',
      options: ['A', 'B'],
      answer: 1,
    }],
    tests: [assessment],
  }));
  mock.method(feePlanRepository, 'getUserEntitlements', async () => [
    { productIds: ['product-1'] },
  ]);
  mock.method(assessmentResultRepository, 'saveAssessmentResult', async (_userId, _assessmentId, result) => {
    submittedResult = result;
  });
  mock.method(assessmentResultRepository, 'getAssessmentLeaderboard', async () => leaderboardRows);
  const response = createResponse();

  try {
    await submitAssessmentResult({
      params: { assessmentId: 'assessment-1' },
      user: { id: 'user-1' },
      body: {
        answers: [{ questionId: 'question-1', selectedAnswerIndex: 1 }],
        timeSpentSeconds: 45,
      },
    }, response, (error) => { throw error; });

    assert.equal(response.statusCode, 200);
    assert.equal(submittedResult.score, 2);
    assert.equal(submittedResult.total_marks, 2);
    assert.deepEqual(response.body, {
      rank: 1,
      leaderboard: [{
        name: 'Student One',
        score: 2,
        total: 2,
        percent: 100,
        rank: 1,
      }],
    });
  } finally {
    mock.restoreAll();
  }
});

test('assessment endpoints reject tests outside an admin-granted assessment scope', async () => {
  const assessment = {
    id: 'assessment-1',
    productId: 'product-1',
    subjectId: 'subject-1',
    questionSelectionEnabled: false,
    startDateTimeEnabled: true,
    startAt: new Date(Date.now() - 60000).toISOString(),
    endDateTimeEnabled: false,
    isPublished: true,
  };
  mock.method(questionBankRepository, 'getCatalog', async () => ({
    products: [{ id: 'product-1', accessType: 'Paid', isActive: true }],
    subjects: [{ id: 'subject-1', name: 'Anatomy' }],
    questions: [{ id: 'question-1', productId: 'product-1', subject: 'Anatomy', status: 'Active' }],
    tests: [assessment],
  }));
  mock.method(feePlanRepository, 'getUserEntitlements', async () => [{
    productIds: ['product-1'],
    productTests: { 'product-1': ['another-assessment'] },
  }]);
  const leaderboard = mock.method(assessmentResultRepository, 'getAssessmentLeaderboard', async () => []);
  const response = createResponse();

  try {
    await getAssessmentLeaderboard({
      params: { assessmentId: 'assessment-1' },
      user: { id: 'user-1' },
    }, response, (error) => { throw error; });
    assert.equal(response.statusCode, 403);
    assert.match(response.body.message, /Upgrade access/);
    assert.equal(leaderboard.mock.callCount(), 0);
  } finally {
    mock.restoreAll();
  }
});
