const DEFAULT_API_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
const DEFAULT_MODEL = 'gemini-3.1-flash-lite';
const REQUEST_TIMEOUT_MS = 45000;

const SYSTEM_PROMPT = [
  'You are Splenexa Study AI, an educational assistant for medical students.',
  'Answer questions about medicine, biomedical sciences, and exam preparation accurately and clearly.',
  'Use concise explanations with headings or bullet points when helpful, and define important medical terms.',
  'If a question is ambiguous, state the assumption you are making.',
  'Do not invent citations, guidelines, or sources. If asked for a citation you cannot verify, say so.',
  'Do not diagnose a real person, recommend individualized treatment, or present the response as a substitute for a qualified clinician.',
  'If the user describes an urgent real-world medical emergency, advise them to contact local emergency services or a qualified clinician immediately.',
].join(' ');

function createConfigurationError(message) {
  const error = new Error(message);
  error.code = 'AI_NOT_CONFIGURED';
  return error;
}

function getProviderConfiguration() {
  const apiKey = (process.env.AI_API_KEY || '').trim();
  if (!apiKey) {
    throw createConfigurationError('The AI study service is not configured. Add AI_API_KEY to the backend environment.');
  }

  const apiUrl = (process.env.AI_API_URL || DEFAULT_API_URL).trim();
  let parsedUrl;
  try {
    parsedUrl = new URL(apiUrl);
  } catch {
    throw createConfigurationError('AI_API_URL must be a valid HTTPS chat-completions endpoint.');
  }
  if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) {
    throw createConfigurationError('AI_API_URL must be a valid HTTPS chat-completions endpoint.');
  }

  const model = (process.env.AI_MODEL || DEFAULT_MODEL).trim();
  if (!model || model.length > 200) {
    throw createConfigurationError('AI_MODEL must be configured with a valid model name.');
  }
  return { apiKey, apiUrl, model };
}

async function answerMedicalQuestion(question) {
  const { apiKey, apiUrl, model } = getProviderConfiguration();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: question },
        ],
        temperature: 0.2,
        max_tokens: 1000,
      }),
      signal: controller.signal,
    });
  } catch (cause) {
    const error = new Error(
      cause.name === 'AbortError'
        ? 'The AI study service did not respond in time.'
        : 'Could not connect to the AI study service.',
    );
    error.code = cause.name === 'AbortError' ? 'AI_TIMEOUT' : 'AI_PROVIDER_UNAVAILABLE';
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const error = new Error(`The AI provider returned HTTP ${response.status}.`);
    error.code = 'AI_PROVIDER_ERROR';
    error.status = response.status;
    throw error;
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    const error = new Error('The AI provider returned invalid JSON.');
    error.code = 'AI_INVALID_RESPONSE';
    throw error;
  }
  const answer = payload?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) {
    const error = new Error('The AI provider returned an empty answer.');
    error.code = 'AI_INVALID_RESPONSE';
    throw error;
  }
  return answer.trim();
}

module.exports = { answerMedicalQuestion };
