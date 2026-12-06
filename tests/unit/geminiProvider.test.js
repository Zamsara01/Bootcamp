const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeWithGemini, normalizeModelName } = require('../../src/services/ai/visionProvider');
const { env } = require('../../src/config/env');

function mockResponse(status, jsonBody) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return jsonBody;
    },
  };
}

test('normalizeModelName evita prefijos duplicados models/models/', () => {
  assert.equal(normalizeModelName('models/gemini-3.8-flash'), 'gemini-3.8-flash');
  assert.equal(normalizeModelName('gemini-3.8-flash'), 'gemini-3.8-flash');
});

test('analyzeWithGemini: conexión básica con texto y análisis de imagen válida (mock)', async () => {
  const origKey = env.geminiApiKey;
  const origModel = env.geminiModel;
  env.geminiApiKey = 'fake-key-for-unit-test';
  env.geminiModel = 'gemini-3.8-flash';

  try {
    let capturedUrl = '';
    let capturedBody = null;
    const fakeFetch = async (url, opts) => {
      capturedUrl = url;
      capturedBody = JSON.parse(opts.body);
      return mockResponse(200, {
        candidates: [{ content: { parts: [{ text: JSON.stringify({ ok: true, nombre_pieza: 'Pastilla' }) }] } }],
      });
    };

    const textRes = await analyzeWithGemini({ textPrompt: 'Responde JSON' }, fakeFetch);
    assert.equal(textRes.ok, true);
    assert.match(capturedUrl, /\/v1beta\/models\/gemini-3\.8-flash:generateContent/);
    assert.equal(capturedUrl.includes('models/models/'), false);

    const imgRes = await analyzeWithGemini(
      { buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]), mimeType: 'image/png' },
      fakeFetch
    );
    assert.equal(imgRes.nombre_pieza, 'Pastilla');
    assert.equal(capturedBody.contents[0].parts[1].inline_data.mime_type, 'image/png');
  } finally {
    env.geminiApiKey = origKey;
    env.geminiModel = origModel;
  }
});

test('analyzeWithGemini: API key ausente retorna 503', async () => {
  const origKey = env.geminiApiKey;
  env.geminiApiKey = '';
  try {
    await assert.rejects(
      () => analyzeWithGemini({ textPrompt: 'hola' }),
      (err) => err.statusCode === 503 && err.code === 'AI_PROVIDER_NOT_CONFIGURED'
    );
  } finally {
    env.geminiApiKey = origKey;
  }
});

test('analyzeWithGemini: conserva códigos HTTP 404, 429, 500 y 503 del proveedor', async () => {
  const origKey = env.geminiApiKey;
  env.geminiApiKey = 'fake-key-for-unit-test';
  try {
    await assert.rejects(
      () =>
        analyzeWithGemini({ textPrompt: 'hola' }, async () =>
          mockResponse(404, { error: { code: 404, message: 'Model not found', status: 'NOT_FOUND' } })
        ),
      (err) => err.statusCode === 404 && err.code === 'AI_MODEL_NOT_FOUND'
    );

    await assert.rejects(
      () =>
        analyzeWithGemini({ textPrompt: 'hola' }, async () =>
          mockResponse(429, { error: { code: 429, message: 'Quota exceeded', status: 'RESOURCE_EXHAUSTED' } })
        ),
      (err) => err.statusCode === 429 && err.code === 'AI_QUOTA_EXCEEDED'
    );

    await assert.rejects(
      () =>
        analyzeWithGemini({ textPrompt: 'hola' }, async () =>
          mockResponse(500, { error: { code: 500, message: 'Internal error', status: 'INTERNAL' } })
        ),
      (err) => err.statusCode === 500 && err.code === 'AI_PROVIDER_UNAVAILABLE'
    );

    await assert.rejects(
      () =>
        analyzeWithGemini({ textPrompt: 'hola' }, async () =>
          mockResponse(503, { error: { code: 503, message: 'Unavailable', status: 'UNAVAILABLE' } })
        ),
      (err) => err.statusCode === 503 && err.code === 'AI_PROVIDER_UNAVAILABLE'
    );
  } finally {
    env.geminiApiKey = origKey;
  }
});
