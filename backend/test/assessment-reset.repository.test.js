const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const supabase = require('../src/db/supabase');
const repository = require('../src/db/assessment-reset.repository');

function createClient(result) {
  const calls = { table: null, operation: null, values: null, options: null, filters: [] };
  const query = {
    upsert(values, options) {
      calls.operation = 'upsert';
      calls.values = values;
      calls.options = options;
      return this;
    },
    delete() {
      calls.operation = 'delete';
      return this;
    },
    eq(column, value) {
      calls.filters.push([column, value]);
      return this;
    },
    select(columns) {
      calls.columns = columns;
      return this;
    },
    async single() {
      return result;
    },
    async maybeSingle() {
      return result;
    },
  };
  return {
    calls,
    client: {
      from(table) {
        calls.table = table;
        return query;
      },
    },
  };
}

test('createAssessmentReset upserts one reset per user and assessment', async () => {
  const database = createClient({ data: { assessment_id: 'test-1' }, error: null });
  mock.method(supabase, 'getClient', () => database.client);

  try {
    const result = await repository.createAssessmentReset('user-1', 'test-1');
    assert.deepEqual(result, { assessment_id: 'test-1' });
    assert.equal(database.calls.table, 'app_user_assessment_resets');
    assert.equal(database.calls.operation, 'upsert');
    assert.deepEqual(database.calls.values, {
      user_id: 'user-1',
      assessment_id: 'test-1',
      reset_at: database.calls.values.reset_at,
    });
    assert.ok(Number.isFinite(Date.parse(database.calls.values.reset_at)));
    assert.deepEqual(database.calls.options, { onConflict: 'user_id,assessment_id' });
  } finally {
    mock.restoreAll();
  }
});

test('consumeAssessmentReset scopes deletion to the signed-in user and assessment', async () => {
  const database = createClient({ data: { assessment_id: 'test-1' }, error: null });
  mock.method(supabase, 'getClient', () => database.client);

  try {
    assert.equal(await repository.consumeAssessmentReset('user-1', 'test-1'), true);
    assert.equal(database.calls.operation, 'delete');
    assert.deepEqual(database.calls.filters, [
      ['user_id', 'user-1'],
      ['assessment_id', 'test-1'],
    ]);
  } finally {
    mock.restoreAll();
  }
});

test('consumeAssessmentReset reports when there is no pending reset', async () => {
  const database = createClient({ data: null, error: null });
  mock.method(supabase, 'getClient', () => database.client);

  try {
    assert.equal(await repository.consumeAssessmentReset('user-1', 'test-1'), false);
  } finally {
    mock.restoreAll();
  }
});
