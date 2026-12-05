const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const controller = require('../src/controllers/ai-search.controller');
const medicalAiService = require('../src/services/medical-ai.service');

function createResponse() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('AI search returns the generated study answer and medical-use disclaimer', async () => {
  const serviceCall = mock.method(medicalAiService, 'answerMedicalQuestion', async () => 'The answer is educational.');
  const response = createResponse();

  try {
    await controller.search({ body: { question: ' Explain the cardiac cycle. ' } }, response);
    assert.deepEqual(serviceCall.mock.calls[0].arguments, ['Explain the cardiac cycle.']);
    assert.deepEqual(response.body, {
      answer: 'The answer is educational.',
      disclaimer: 'For study only. Verify important details with trusted sources; this is not personal medical advice. Do not enter patient-identifying information.',
    });
  } finally {
    mock.restoreAll();
  }
});

test('AI search rejects blank and oversized questions before calling the provider', async () => {
  const serviceCall = mock.method(medicalAiService, 'answerMedicalQuestion', async () => 'unused');
  const response = createResponse();

  try {
    await controller.search({ body: { question: '  ' } }, response);
    assert.equal(response.statusCode, 400);
    await controller.search({ body: { question: 'x'.repeat(1001) } }, response);
    assert.equal(response.statusCode, 400);
    assert.equal(serviceCall.mock.callCount(), 0);
  } finally {
    mock.restoreAll();
  }
});

test('AI search reports missing provider configuration clearly', async () => {
  const serviceCall = mock.method(medicalAiService, 'answerMedicalQuestion', async () => {
    const error = new Error('AI_API_KEY is missing.');
    error.code = 'AI_NOT_CONFIGURED';
    throw error;
  });
  const response = createResponse();

  try {
    await controller.search({ body: { question: 'What is the nephron?' } }, response);
    assert.equal(response.statusCode, 503);
    assert.match(response.body.message, /AI_API_KEY/);
    assert.equal(serviceCall.mock.callCount(), 1);
  } finally {
    mock.restoreAll();
  }
});
