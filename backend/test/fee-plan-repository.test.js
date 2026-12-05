const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const supabase = require('../src/db/supabase');
const repository = require('../src/db/fee-plan.repository');

const planId = '9a6cfdf0-3fc7-4e31-865a-a6fc875df210';
const storedPlan = {
  id: planId,
  name: 'Foundation',
  description: 'Build your MCQ knowledge',
  product_ids: ['product-1'],
  product_subjects: {},
  product_tests: {},
  payment_mode: 'One-time',
  status: 'Published',
  created_at: '2026-11-28T00:00:00.000Z',
  updated_at: '2026-11-28T00:00:00.000Z',
};
const storedPrice = {
  fee_plan_id: planId,
  duration_months: 3,
  actual_price: '1500.00',
  offer_price: '499.00',
};

function createListQuery(data, onIs = () => {}) {
  const query = {
    select() { return this; },
    order() { return this; },
    eq() { return this; },
    gt() { return this; },
    lte() { return this; },
    is(column, value) { onIs(column, value); return this; },
    in() { return this; },
    then(resolve, reject) {
      return Promise.resolve({ data, error: null }).then(resolve, reject);
    },
  };
  return query;
}

test('active plan entitlements can be listed for the admin student directory', async () => {
  const entitlements = [{
    user_id: 'user-id',
    plan_name: 'Foundation',
    product_ids: ['product-1'],
  }];
  mock.method(supabase, 'getClient', () => ({
    from(table) {
      assert.equal(table, 'fee_plan_entitlements');
      return createListQuery(entitlements);
    },
  }));

  try {
    assert.deepEqual(await repository.getActiveEntitlementsForAdmin(), [{
      userId: 'user-id',
      planName: 'Foundation',
      productIds: ['product-1'],
    }]);
  } finally {
    mock.restoreAll();
  }
});

test('admin payment summary aggregates captured and pending paise into rupees', async () => {
  const filters = [];
  const rowsByTable = {
    payment_transactions: [
      { id: 'txn-1', amount: 12500, captured_at: '2026-12-01T10:00:00.000Z' },
      { id: 'txn-2', amount: 49900, captured_at: '2026-12-02T10:00:00.000Z' },
    ],
    payment_orders: [
      { id: 'order-1', amount: 99900, created_at: '2026-12-02T10:00:00.000Z' },
    ],
  };
  const client = {
    from(table) {
      const query = {
        select(columns, options) {
          filters.push([table, 'select', columns, options]);
          return this;
        },
        eq(column, value) { filters.push([table, 'eq', column, value]); return this; },
        gt(column, value) { filters.push([table, 'gt', column, value]); return this; },
        gte(column, value) { filters.push([table, 'gte', column, value]); return this; },
        lt(column, value) { filters.push([table, 'lt', column, value]); return this; },
        order(column, options) { filters.push([table, 'order', column, options]); return this; },
        range(from, to) { filters.push([table, 'range', from, to]); return this; },
        then(resolve, reject) {
          const result = table === 'fee_plan_entitlements'
            ? { data: null, count: 4, error: null }
            : { data: rowsByTable[table], error: null };
          return Promise.resolve(result).then(resolve, reject);
        },
      };
      return query;
    },
  };
  mock.method(supabase, 'getClient', () => client);

  try {
    assert.deepEqual(await repository.getAdminPaymentSummary({
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-03T00:00:00.000Z',
    }), {
      revenue: 624,
      successfulPayments: 2,
      pendingPayments: 1,
      pendingAmount: 999,
      failedPayments: null,
      failedPaymentTracking: 'not_recorded',
      activePaidEntitlements: 4,
    });
    assert.ok(filters.some(([table, method, column, value]) =>
      table === 'payment_transactions' && method === 'eq' && column === 'status' && value === 'captured'));
    assert.ok(filters.some(([table, method, column]) =>
      table === 'payment_orders' && method === 'eq' && column === 'status'));
  } finally {
    mock.restoreAll();
  }
});

test('admin plan read maps separate database prices to actual and offer values', async () => {
  const client = {
    from(table) {
      return table === 'fee_plans'
        ? createListQuery([storedPlan])
        : createListQuery([storedPrice]);
    },
  };
  mock.method(supabase, 'getClient', () => client);

  try {
    const [plan] = await repository.getAdminPlans();
    assert.equal(plan.id, planId);
    assert.equal(plan.pricingOptions[0].actualPrice, 1500);
    assert.equal(plan.pricingOptions[0].offerPrice, 499);
    assert.equal(plan.pricingOptions[0].price, 499);
    assert.equal(plan.baseFee, 499);
  } finally {
    mock.restoreAll();
  }
});

test('plan save writes durations and both prices through the transaction RPC', async () => {
  let rpcCall;
  const client = {
    rpc: async (name, parameters) => {
      rpcCall = { name, parameters };
      return { data: planId, error: null };
    },
    from(table) {
      return table === 'fee_plans'
        ? createListQuery([storedPlan])
        : createListQuery([storedPrice]);
    },
  };
  mock.method(supabase, 'getClient', () => client);
  const plan = {
    name: 'Foundation',
    description: 'Build your MCQ knowledge',
    productIds: ['product-1'],
    productSubjects: {},
    productTests: {},
    paymentMode: 'One-time',
    status: 'Published',
    pricingOptions: [{ months: 3, actualPrice: 1500, offerPrice: 499 }],
    deletedPricingMonths: [6],
  };

  try {
    await repository.savePlan(plan);
    assert.equal(rpcCall.name, 'save_fee_plan');
    assert.deepEqual(rpcCall.parameters.p_pricing_options, plan.pricingOptions);
    assert.deepEqual(rpcCall.parameters.p_deleted_pricing_months, plan.deletedPricingMonths);
    assert.equal(rpcCall.parameters.p_id, null);
    assert.equal(rpcCall.parameters.p_product_ids[0], 'product-1');
  } finally {
    mock.restoreAll();
  }
});

test('payment order persistence stores the selected prices from the server', async () => {
  let inserted;
  const query = {
    insert(value) {
      inserted = value;
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve({ data: null, error: null }).then(resolve, reject);
    },
  };
  mock.method(supabase, 'getClient', () => ({ from: () => query }));

  try {
    await repository.createPaymentOrder({
      razorpayOrderId: 'order_test_1',
      userId: 'user-id',
      feePlanId: planId,
      planName: 'Foundation',
      productIds: ['product-1'],
      durationMonths: 3,
      actualPrice: 1500,
      offerPrice: 499,
      amount: 49900,
      currency: 'INR',
    });
    assert.equal(inserted.actual_price, 1500);
    assert.equal(inserted.offer_price, 499);
    assert.equal(inserted.amount, 49900);
  } finally {
    mock.restoreAll();
  }
});

test('admin access grants are persisted with their selected scope and dates', async () => {
  let inserted;
  const query = {
    insert(value) {
      inserted = value;
      return this;
    },
    select() {
      return Promise.resolve({ data: [{ id: 'grant-1' }, { id: 'grant-2' }], error: null });
    },
  };
  mock.method(supabase, 'getClient', () => ({ from: () => query }));

  try {
    const grantCount = await repository.createAdminAccessGrants([{
      userId: 'user-1',
      productId: 'product-1',
      subjectNames: ['Anatomy'],
      testIds: ['assessment-1'],
      startsAt: '2026-12-10T00:00:00.000Z',
      validUntil: '2026-12-17T00:00:00.000Z',
    }, {
      userId: 'user-2',
      productId: 'product-1',
      subjectNames: null,
      testIds: null,
      startsAt: '2026-12-10T00:00:00.000Z',
      validUntil: '2026-12-17T00:00:00.000Z',
    }]);
    assert.equal(grantCount, 2);
    assert.deepEqual(inserted[0], {
      user_id: 'user-1',
      product_id: 'product-1',
      subject_names: ['Anatomy'],
      test_ids: ['assessment-1'],
      starts_at: '2026-12-10T00:00:00.000Z',
      valid_until: '2026-12-17T00:00:00.000Z',
    });
    assert.equal(inserted[1].subject_names, null);
    assert.equal(inserted[1].test_ids, null);
  } finally {
    mock.restoreAll();
  }
});

test('admin access reconciliation forwards scoped grants and empty revocation payloads', async () => {
  const rpcCalls = [];
  mock.method(supabase, 'getClient', () => ({
    rpc: async (name, parameters) => {
      rpcCalls.push({ name, parameters });
      return { data: 1, error: null };
    },
  }));
  const grants = [{
    productId: 'product-1',
    subjectNames: ['Anatomy'],
    testIds: [],
    startsAt: '2026-12-10T00:00:00.000Z',
    validUntil: '2026-12-17T00:00:00.000Z',
  }];

  try {
    await repository.reconcileAdminAccessGrants('user-1', grants);
    await repository.reconcileAdminAccessGrants('user-1', []);
    assert.deepEqual(rpcCalls, [{
      name: 'reconcile_admin_product_access_grants',
      parameters: { p_user_id: 'user-1', p_grants: grants },
    }, {
      name: 'reconcile_admin_product_access_grants',
      parameters: { p_user_id: 'user-1', p_grants: [] },
    }]);
  } finally {
    mock.restoreAll();
  }
});

test('admin access product lookup is limited to one student active grants', async () => {
  const filters = [];
  mock.method(supabase, 'getClient', () => ({
    from(table) {
      assert.equal(table, 'admin_product_access_grants');
      return {
        select() { return this; },
        eq(column, value) { filters.push([column, value]); return this; },
        is(column, value) { filters.push([column, value]); return this; },
        then(resolve, reject) {
          return Promise.resolve({ data: [{ product_id: 'product-1' }], error: null }).then(resolve, reject);
        },
      };
    },
  }));

  try {
    assert.deepEqual(await repository.getAdminAccessGrantProductIds('user-1'), ['product-1']);
    assert.deepEqual(filters, [['user_id', 'user-1'], ['revoked_at', null]]);
  } finally {
    mock.restoreAll();
  }
});

test('admin access grants can be listed with revoked records', async () => {
  const rows = [{
    id: 'grant-1',
    user_id: 'user-1',
    product_id: 'product-1',
    revoked_at: '2026-12-03T00:00:00.000Z',
  }];
  mock.method(supabase, 'getClient', () => ({
    from(table) {
      assert.equal(table, 'admin_product_access_grants');
      return createListQuery(rows);
    },
  }));

  try {
    assert.deepEqual(await repository.getAdminAccessGrants(), rows);
  } finally {
    mock.restoreAll();
  }
});

test('admin access grants can be extended and revoked persistently', async () => {
  const updates = [];
  const query = {
    update(values) { updates.push(values); return this; },
    eq(column, value) { updates.push([column, value]); return this; },
    is(column, value) { updates.push([column, value]); return this; },
    select() { return this; },
    maybeSingle: async () => ({ data: { id: 'grant-1' }, error: null }),
  };
  mock.method(supabase, 'getClient', () => ({
    from(table) {
      assert.equal(table, 'admin_product_access_grants');
      return query;
    },
  }));

  try {
    assert.deepEqual(await repository.updateAdminAccessGrantExpiry('grant-1', '2027-01-01T23:59:59.999Z'), { id: 'grant-1' });
    assert.deepEqual(updates[0], { valid_until: '2027-01-01T23:59:59.999Z' });
    updates.length = 0;
    assert.deepEqual(await repository.revokeAdminAccessGrant('grant-1'), { id: 'grant-1' });
    assert.equal(typeof updates[0].revoked_at, 'string');
    assert.deepEqual(updates[1], ['id', 'grant-1']);
    assert.deepEqual(updates[2], ['revoked_at', null]);
  } finally {
    mock.restoreAll();
  }
});

test('active user entitlements combine purchased plans and currently active admin grants', async () => {
  const purchased = [{
    fee_plan_id: planId,
    plan_name: 'Foundation',
    product_ids: ['product-1'],
    duration_months: 3,
    purchased_at: '2026-12-01T00:00:00.000Z',
    valid_until: '2027-03-01T00:00:00.000Z',
  }];
  const adminGrants = [{
    product_id: 'qbank-1',
    subject_names: ['Anatomy'],
    test_ids: ['assessment-1'],
    starts_at: '2026-12-02T00:00:00.000Z',
    valid_until: '2026-12-09T00:00:00.000Z',
    created_at: '2026-12-02T00:00:00.000Z',
  }];
  const grantFilters = [];
  mock.method(supabase, 'getClient', () => ({
    from(table) {
      if (table === 'fee_plan_entitlements') return createListQuery(purchased);
      if (table === 'admin_product_access_grants') {
        return createListQuery(adminGrants, (column, value) => grantFilters.push([column, value]));
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }));

  try {
    const entitlements = await repository.getUserEntitlements('user-1');
    assert.equal(entitlements.length, 2);
    assert.deepEqual(entitlements[0].productIds, ['product-1']);
    assert.deepEqual(entitlements[1], {
      planId: null,
      planName: 'Admin access',
      productIds: ['qbank-1'],
      productSubjects: { 'qbank-1': ['Anatomy'] },
      productTests: { 'qbank-1': ['assessment-1'] },
      purchasedAt: '2026-12-02T00:00:00.000Z',
      startsAt: '2026-12-02T00:00:00.000Z',
      validUntil: '2026-12-09T00:00:00.000Z',
    });
    assert.ok(grantFilters.some(([column, value]) => column === 'revoked_at' && value === null));
  } finally {
    mock.restoreAll();
  }
});
