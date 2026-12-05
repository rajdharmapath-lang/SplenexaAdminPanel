const test = require('node:test');
const assert = require('node:assert/strict');
const controller = require('../src/controllers/app-config.controller');

function createResponse() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('public app config returns only the configured privacy policy URL', () => {
  const previousUrl = process.env.PRIVACY_POLICY_URL;
  process.env.PRIVACY_POLICY_URL = ' https://splenexa.example/privacy ';
  const response = createResponse();

  try {
    controller.getPublicAppConfig({}, response);
    assert.deepEqual(response.body, {
      privacyPolicyUrl: 'https://splenexa.example/privacy',
    });
  } finally {
    if (previousUrl === undefined) delete process.env.PRIVACY_POLICY_URL;
    else process.env.PRIVACY_POLICY_URL = previousUrl;
  }
});

test('public app config reports a missing privacy policy URL', () => {
  const previousUrl = process.env.PRIVACY_POLICY_URL;
  delete process.env.PRIVACY_POLICY_URL;
  const response = createResponse();

  try {
    controller.getPublicAppConfig({}, response);
    assert.equal(response.statusCode, 503);
    assert.equal(typeof response.body.message, 'string');
  } finally {
    if (previousUrl !== undefined) process.env.PRIVACY_POLICY_URL = previousUrl;
  }
});

test('public app config rejects non-web privacy policy URLs', () => {
  const previousUrl = process.env.PRIVACY_POLICY_URL;
  process.env.PRIVACY_POLICY_URL = 'javascript:alert(1)';
  const response = createResponse();

  try {
    controller.getPublicAppConfig({}, response);
    assert.equal(response.statusCode, 503);
    assert.match(response.body.message, /HTTP or HTTPS/);
  } finally {
    if (previousUrl === undefined) delete process.env.PRIVACY_POLICY_URL;
    else process.env.PRIVACY_POLICY_URL = previousUrl;
  }
});
