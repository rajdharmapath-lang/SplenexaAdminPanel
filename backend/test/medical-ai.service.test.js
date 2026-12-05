const test = require('node:test');
const mock = require('node:test').mock;
const assert = require('node:assert/strict');
const service = require('../src/services/medical-ai.service');

function preserveAiEnvironment() {
  const previous = {
    AI_API_KEY: process.env.AI_API_KEY,
    AI_API_URL: process.env.AI_API_URL,
    AI_MODEL: process.env.AI_MODEL,
  };
  return () => {
    Object.entries(previous).forEach(([key, value]) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    });
  };
}

test('medical AI uses a server-side OpenAI-compatible API and study safety instructions', async () => {
  const restoreEnvironment = preserveAiEnvironment();
  process.env.AI_API_KEY = 'test-secret';
  process.env.AI_API_URL = 'https://ai.example.test/v1/chat/completions';
  process.env.AI_MODEL = 'study-model';
  const fetchCall = mock.method(global, 'fetch', async () => ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: '  A concise study answer.  ' } }] }),
  }));

  try {
    assert.equal(await service.answerMedicalQuestion('Explain an ECG.'), 'A concise study answer.');
    const [url, options] = fetchCall.mock.calls[0].arguments;
    assert.equal(url, process.env.AI_API_URL);
    assert.equal(options.headers.Authorization, 'Bearer test-secret');
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, 'study-model');
    assert.match(payload.messages[0].content, /educational assistant for medical students/);
    assert.match(payload.messages[0].content, /Do not diagnose a real person/);
    assert.deepEqual(payload.messages[1], { role: 'user', content: 'Explain an ECG.' });
  } finally {
    mock.restoreAll();
    restoreEnvironment();
  }
});

test('medical AI defaults to the Gemini OpenAI-compatible endpoint and Flash-Lite model', async () => {
  const restoreEnvironment = preserveAiEnvironment();
  process.env.AI_API_KEY = 'test-gemini-key';
  delete process.env.AI_API_URL;
  delete process.env.AI_MODEL;
  const fetchCall = mock.method(global, 'fetch', async () => ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: 'Gemini study answer.' } }] }),
  }));

  try {
    assert.equal(await service.answerMedicalQuestion('Explain a reflex arc.'), 'Gemini study answer.');
    const [url, options] = fetchCall.mock.calls[0].arguments;
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer test-gemini-key');
    assert.equal(JSON.parse(options.body).model, 'gemini-3.1-flash-lite');
  } finally {
    mock.restoreAll();
    restoreEnvironment();
  }
});

test('medical AI rejects non-HTTPS provider URLs', async () => {
  const restoreEnvironment = preserveAiEnvironment();
  process.env.AI_API_KEY = 'test-secret';
  process.env.AI_API_URL = 'http://ai.example.test/v1/chat/completions';

  try {
    await assert.rejects(
      service.answerMedicalQuestion('Explain an ECG.'),
      { code: 'AI_NOT_CONFIGURED' },
    );
  } finally {
    restoreEnvironment();
  }
});

test('medical AI requires its backend-only API key', async () => {
  const restoreEnvironment = preserveAiEnvironment();
  delete process.env.AI_API_KEY;

  try {
    await assert.rejects(
      service.answerMedicalQuestion('Explain an ECG.'),
      { code: 'AI_NOT_CONFIGURED' },
    );
  } finally {
    restoreEnvironment();
  }
});
