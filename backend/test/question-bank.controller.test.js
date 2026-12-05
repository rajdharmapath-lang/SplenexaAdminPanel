const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const feePlanRepository = require('../src/db/fee-plan.repository');
const questionBankRepository = require('../src/db/question-bank.repository');
const controller = require('../src/controllers/question-bank.controller');

function createResponse() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

const catalog = {
  products: [{ id: 'qbank-1', accessType: 'Paid', isActive: true }],
  subjects: [
    { id: 'subject-1', productId: 'qbank-1', name: 'Anatomy' },
    { id: 'subject-2', productId: 'qbank-1', name: 'Physiology' },
  ],
  questions: [
    { id: 'question-1', productId: 'qbank-1', subject: 'Anatomy', status: 'Active' },
    { id: 'question-2', productId: 'qbank-1', subject: 'Physiology', status: 'Active' },
    { id: 'question-3', productId: 'qbank-1', subject: 'Anatomy', status: 'Active' },
  ],
  tests: [
    {
      id: 'assessment-1',
      productId: 'qbank-1',
      subjectId: 'subject-1',
      topic: '',
      questionSelectionEnabled: true,
      questionIds: ['question-1'],
    },
    {
      id: 'assessment-2',
      productId: 'qbank-1',
      subjectId: 'subject-2',
      topic: '',
      questionSelectionEnabled: false,
      questionIds: [],
    },
    {
      id: 'assessment-3',
      productId: 'qbank-1',
      subjectId: 'subject-1',
      topic: '',
      questionSelectionEnabled: false,
      questionIds: [],
    },
  ],
};

test('Question Bank catalog limits an admin assessment grant to its selected assessment', async () => {
  mock.method(questionBankRepository, 'getCatalog', async () => catalog);
  mock.method(feePlanRepository, 'getUserEntitlements', async () => [{
    productIds: ['qbank-1'],
    productSubjects: { 'qbank-1': null },
    productTests: { 'qbank-1': ['assessment-1'] },
  }]);
  const response = createResponse();

  try {
    await controller.getAppCatalog({ user: { id: 'user-1' } }, response, (error) => { throw error; });
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.products[0].hasAccess, true);
    assert.deepEqual(response.body.subjects.map((subject) => subject.name), ['Anatomy']);
    assert.deepEqual(response.body.tests.map((assessment) => assessment.id), ['assessment-1']);
    assert.deepEqual(response.body.questions.map((question) => question.id), ['question-1']);
  } finally {
    mock.restoreAll();
  }
});

test('Question Bank catalog still returns all product content for a purchased product', async () => {
  mock.method(questionBankRepository, 'getCatalog', async () => catalog);
  mock.method(feePlanRepository, 'getUserEntitlements', async () => [{
    productIds: ['qbank-1'],
  }]);
  const response = createResponse();

  try {
    await controller.getAppCatalog({ user: { id: 'user-1' } }, response, (error) => { throw error; });
    assert.equal(response.body.products[0].hasAccess, true);
    assert.equal(response.body.subjects.length, 2);
    assert.equal(response.body.tests.length, 3);
    assert.equal(response.body.questions.length, 3);
  } finally {
    mock.restoreAll();
  }
});

test('App product-name endpoint returns IDs and display names for access details', async () => {
  const products = [
    { id: 'product-1', name: 'FMGE Practice' },
    { id: 'product-2', name: 'Subject Tests' },
  ];
  mock.method(questionBankRepository, 'getProductNames', async () => products);
  const response = createResponse();

  try {
    await controller.getAppProductNames({}, response, (error) => { throw error; });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body.products, products);
  } finally {
    mock.restoreAll();
  }
});
