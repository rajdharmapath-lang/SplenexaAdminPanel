const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const repository = require('../src/db/fee-plan.repository');
const controller = require('../src/controllers/fee-plan.controller');
const questionBankRepository = require('../src/db/question-bank.repository');
const userRepository = require('../src/db/user.repository');

const validPlan = {
  name: 'Foundation',
  description: 'Build your MCQ knowledge',
  productIds: ['product-1'],
  productSubjects: {},
  productTests: {},
  pricingOptions: [
    { months: 3, actualPrice: 1500, offerPrice: 499 },
    { months: 6, actualPrice: 3000, offerPrice: 999 },
  ],
  paymentMode: 'One-time payment',
  status: 'Published',
};
const userId = 'c5f265d2-c95c-4501-95c9-f900264a8378';

function createResponse() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('fee plan normalization keeps actual and offer prices and normalizes payment mode', () => {
  const result = controller.normalizePlan(validPlan);
  assert.equal(result.error, undefined);
  assert.deepEqual(result.plan.pricingOptions, validPlan.pricingOptions);
  assert.deepEqual(result.plan.deletedPricingMonths, []);
  assert.equal(result.plan.paymentMode, 'One-time');
});

test('fee plan normalization accepts only explicitly removed existing durations', () => {
  const result = controller.normalizePlan({
    ...validPlan,
    deletedPricingMonths: [12],
  });
  assert.equal(result.error, undefined);
  assert.deepEqual(result.plan.deletedPricingMonths, [12]);

  const invalid = controller.normalizePlan({
    ...validPlan,
    deletedPricingMonths: [3],
  });
  assert.equal(invalid.error, 'Deleted plan durations must be unique valid months and cannot also be saved.');
});

test('fee plan normalization rejects offer prices above actual prices', () => {
  const result = controller.normalizePlan({
    ...validPlan,
    pricingOptions: [{ months: 3, actualPrice: 499, offerPrice: 500 }],
  });
  assert.equal(result.error, 'Offer price cannot be greater than actual price.');
});

test('admin save persists and returns the plan with its actual and offer prices', async () => {
  let saved;
  mock.method(repository, 'savePlan', async (plan) => {
    saved = plan;
    return { ...plan, id: '9a6cfdf0-3fc7-4e31-865a-a6fc875df210' };
  });
  const response = createResponse();

  try {
    await controller.saveAdminPlan({ body: validPlan, params: {} }, response, (error) => { throw error; });
    assert.equal(response.statusCode, 201);
    assert.deepEqual(saved.pricingOptions, validPlan.pricingOptions);
    assert.equal(response.body.plan.pricingOptions[0].actualPrice, 1500);
    assert.equal(response.body.plan.pricingOptions[0].offerPrice, 499);
  } finally {
    mock.restoreAll();
  }
});

test('public plan list returns only repository-published plan data', async () => {
  const plans = [{ id: 'published-plan', status: 'Published', pricingOptions: validPlan.pricingOptions }];
  mock.method(repository, 'getPublishedPlans', async () => plans);
  const response = createResponse();

  try {
    await controller.getPublicPlans({}, response, (error) => { throw error; });
    assert.deepEqual(response.body, { plans });
  } finally {
    mock.restoreAll();
  }
});

test('payment summary expands custom dates to an inclusive UTC date range', () => {
  const result = controller.getPaymentSummaryWindow({
    range: 'custom',
    from: '2026-12-01',
    to: '2026-12-03',
  });
  assert.deepEqual(result, {
    window: {
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-04T00:00:00.000Z',
    },
  });
});

test('payment summary rejects invalid date ranges', () => {
  assert.deepEqual(controller.getPaymentSummaryWindow({
    range: 'custom',
    from: '2026-02-30',
    to: '2026-03-01',
  }), { error: 'Choose a valid custom payment date range.' });
  assert.deepEqual(controller.getPaymentSummaryWindow({ range: 'invalid' }), {
    error: 'Select a valid payment reporting period.',
  });
});

test('admin payment summary returns repository data for the requested period', async () => {
  const summary = {
    revenue: 1500,
    successfulPayments: 2,
    pendingPayments: 1,
    pendingAmount: 499,
    failedPayments: null,
    failedPaymentTracking: 'not_recorded',
    activePaidEntitlements: 3,
  };
  const repositoryMethod = mock.method(repository, 'getAdminPaymentSummary', async (window) => {
    assert.deepEqual(window, {
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-02T00:00:00.000Z',
    });
    return summary;
  });
  const response = createResponse();

  try {
    await controller.getAdminPaymentSummary({
      query: { range: 'custom', from: '2026-12-01', to: '2026-12-01' },
    }, response, (error) => { throw error; });
    assert.deepEqual(response.body, summary);
    assert.equal(repositoryMethod.mock.callCount(), 1);
  } finally {
    mock.restoreAll();
  }
});

test('admin access grant validates users and persists product scopes with expiry', async () => {
  let savedGrants;
  mock.method(userRepository, 'listAppUsers', async () => [{ id: userId }]);
  mock.method(questionBankRepository, 'getCatalog', async () => ({
    products: [{ id: 'qbank-1', isActive: true }],
    subjects: [{ productId: 'qbank-1', name: 'Anatomy' }],
    tests: [{ id: 'assessment-1', productId: 'qbank-1' }],
  }));
  mock.method(repository, 'createAdminAccessGrants', async (grants) => {
    savedGrants = grants;
    return grants.length;
  });
  const response = createResponse();

  try {
    await controller.createAdminAccessGrants({
      body: {
        userIds: [userId],
        productGrants: [{
          productId: 'qbank-1',
          subjectNames: ['Anatomy'],
          testIds: ['assessment-1'],
        }],
        startsAt: '2026-12-10T00:00:00.000Z',
        validityDays: 7,
      },
    }, response, (error) => { throw error; });
    assert.equal(response.statusCode, 201);
    assert.equal(savedGrants.length, 1);
    assert.equal(savedGrants[0].userId, userId);
    assert.deepEqual(savedGrants[0].subjectNames, ['Anatomy']);
    assert.deepEqual(savedGrants[0].testIds, ['assessment-1']);
    assert.equal(savedGrants[0].startsAt, '2026-12-10T00:00:00.000Z');
    assert.equal(savedGrants[0].validUntil, '2026-12-17T00:00:00.000Z');
    assert.equal(response.body.grantCount, 1);
  } finally {
    mock.restoreAll();
  }
});

test('admin access grant rejects an assessment outside the selected product', async () => {
  mock.method(userRepository, 'listAppUsers', async () => [{ id: userId }]);
  mock.method(questionBankRepository, 'getCatalog', async () => ({
    products: [{ id: 'qbank-1', isActive: true }],
    subjects: [],
    tests: [{ id: 'assessment-2', productId: 'qbank-1' }],
  }));
  const saveGrant = mock.method(repository, 'createAdminAccessGrants', async () => 1);
  const response = createResponse();

  try {
    await controller.createAdminAccessGrants({
      body: {
        userIds: [userId],
        productGrants: [{ productId: 'qbank-1', testIds: ['assessment-1'] }],
        startsAt: '2026-12-10T00:00:00.000Z',
        validityDays: 7,
      },
    }, response, (error) => { throw error; });
    assert.equal(response.statusCode, 400);
    assert.match(response.body.message, /assessments do not belong/);
    assert.equal(saveGrant.mock.callCount(), 0);
  } finally {
    mock.restoreAll();
  }
});

test('admin can reconcile one student product scopes and revoke all by selecting none', async () => {
  mock.method(userRepository, 'getUserById', async () => ({ id: userId }));
  mock.method(questionBankRepository, 'getCatalog', async () => ({
    products: [{ id: 'qbank-1', isActive: false }],
    subjects: [{ productId: 'qbank-1', name: 'Anatomy' }],
    tests: [{ id: 'assessment-1', productId: 'qbank-1' }],
  }));
  mock.method(repository, 'getAdminAccessGrantProductIds', async () => ['qbank-1']);
  const reconcile = mock.method(repository, 'reconcileAdminAccessGrants', async () => 1);
  const response = createResponse();

  try {
    await controller.updateAdminAccessGrants({
      params: { userId },
      body: {
        productGrants: [{
          productId: 'qbank-1',
          subjectNames: ['Anatomy'],
          testIds: ['assessment-1'],
        }],
        startsAt: '2099-12-10T00:00:00.000Z',
        validityDays: 7,
      },
    }, response, (error) => { throw error; });
    assert.deepEqual(reconcile.mock.calls[0].arguments, [
      userId,
      [{
        productId: 'qbank-1',
        subjectNames: ['Anatomy'],
        testIds: ['assessment-1'],
        startsAt: '2099-12-10T00:00:00.000Z',
        validUntil: '2099-12-17T00:00:00.000Z',
      }],
    ]);
    assert.deepEqual(response.body, {
      updated: true,
      productCount: 1,
      startsAt: '2099-12-10T00:00:00.000Z',
      validUntil: '2099-12-17T00:00:00.000Z',
    });

    await controller.updateAdminAccessGrants({
      params: { userId },
      body: {
        productGrants: [],
        startsAt: '2000-12-10T00:00:00.000Z',
        validityDays: 7,
      },
    }, response, (error) => { throw error; });
    assert.deepEqual(reconcile.mock.calls[1].arguments, [userId, []]);
    assert.equal(response.body.productCount, 0);
  } finally {
    mock.restoreAll();
  }
});

test('admin access grant list maps actual student, product, dates, and status', async () => {
  mock.method(repository, 'getAdminAccessGrants', async () => [{
    id: 'grant-1',
    user_id: userId,
    product_id: 'qbank-1',
    subject_names: ['Anatomy'],
    test_ids: ['assessment-1'],
    starts_at: '2026-12-01T00:00:00.000Z',
    valid_until: '2027-01-01T00:00:00.000Z',
    created_at: '2026-12-01T00:00:00.000Z',
    revoked_at: null,
  }, {
    id: 'grant-2',
    user_id: userId,
    product_id: 'image-based-test',
    subject_names: null,
    test_ids: null,
    starts_at: '2026-12-01T00:00:00.000Z',
    valid_until: '2027-01-01T00:00:00.000Z',
    created_at: '2026-12-01T00:00:00.000Z',
    revoked_at: null,
  }]);
  mock.method(userRepository, 'listAppUsers', async () => [{
    id: userId,
    name: 'Student One',
    dialCode: '91',
    phone: '9876543210',
  }]);
  mock.method(questionBankRepository, 'getCatalog', async () => ({
    products: [{ id: 'qbank-1', name: 'Question Bank' }],
    tests: [{ id: 'assessment-1', title: 'Mock Test' }],
  }));
  const response = createResponse();

  try {
    await controller.getAdminAccessGrants({}, response, (error) => { throw error; });
    assert.equal(response.body.grants.length, 2);
    assert.deepEqual(response.body.grants[0], {
      id: 'grant-1',
      userId,
      studentName: 'Student One',
      mobile: '+91 9876543210',
      productName: 'Question Bank',
      productId: 'qbank-1',
      subjectNames: ['Anatomy'],
      testIds: ['assessment-1'],
      tests: ['Mock Test'],
      startsAt: '2026-12-01T00:00:00.000Z',
      validUntil: '2027-01-01T00:00:00.000Z',
      validityDays: 31,
      status: 'Active',
    });
    assert.equal(response.body.grants[1].productName, 'Image Bank');
  } finally {
    mock.restoreAll();
  }
});

test('admin can edit grant expiry and revocation persists', async () => {
  mock.method(repository, 'getAdminAccessGrant', async () => ({
    id: 'grant-1',
    starts_at: '2026-12-01T00:00:00.000Z',
    valid_until: '2026-12-08T00:00:00.000Z',
    revoked_at: null,
  }));
  const update = mock.method(repository, 'updateAdminAccessGrantExpiry', async () => ({ id: 'grant-1' }));
  const response = createResponse();

  try {
    await controller.updateAdminAccessGrant({
      params: { id: '9a6cfdf0-3fc7-4e31-865a-a6fc875df210' },
      body: { validUntil: '2027-01-01T23:59:59.999Z' },
    }, response, (error) => { throw error; });
    assert.equal(response.body.updated, true);
    assert.equal(update.mock.calls[0].arguments[1], '2027-01-01T23:59:59.999Z');
  } finally {
    mock.restoreAll();
  }

  const revoke = mock.method(repository, 'revokeAdminAccessGrant', async () => ({ id: 'grant-1' }));
  const revokeResponse = createResponse();
  try {
    await controller.revokeAdminAccessGrant({
      params: { id: '9a6cfdf0-3fc7-4e31-865a-a6fc875df210' },
    }, revokeResponse, (error) => { throw error; });
    assert.deepEqual(revokeResponse.body, { revoked: true });
    assert.equal(revoke.mock.callCount(), 1);
  } finally {
    mock.restoreAll();
  }
});

test('admin cannot edit revoked grant expiry', async () => {
  mock.method(repository, 'getAdminAccessGrant', async () => ({
    id: 'grant-1',
    starts_at: '2026-12-01T00:00:00.000Z',
    valid_until: '2026-12-08T00:00:00.000Z',
    revoked_at: '2026-12-02T00:00:00.000Z',
  }));
  const update = mock.method(repository, 'updateAdminAccessGrantExpiry', async () => ({ id: 'grant-1' }));
  const response = createResponse();

  try {
    await controller.updateAdminAccessGrant({
      params: { id: '9a6cfdf0-3fc7-4e31-865a-a6fc875df210' },
      body: { validUntil: '2027-01-01T23:59:59.999Z' },
    }, response, (error) => { throw error; });
    assert.equal(response.statusCode, 409);
    assert.equal(update.mock.callCount(), 0);
  } finally {
    mock.restoreAll();
  }
});
