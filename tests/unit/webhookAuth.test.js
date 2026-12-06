const test = require('node:test');
const assert = require('node:assert/strict');
const { requireWebhookToken } = require('../../src/middlewares/webhookAuth');
const { env } = require('../../src/config/env');

function runMiddleware(headers) {
  return new Promise((resolve) => {
    const req = { headers };
    requireWebhookToken(req, {}, (err) => resolve(err || null));
  });
}

test('requireWebhookToken: rechaza sin token, token vacío o token incorrecto (401)', async () => {
  const errMissing = await runMiddleware({});
  assert.equal(errMissing.statusCode, 401);

  const errEmpty = await runMiddleware({ 'x-webhook-token': '   ' });
  assert.equal(errEmpty.statusCode, 401);

  const errWrong = await runMiddleware({ 'x-webhook-token': 'token-invalido' });
  assert.equal(errWrong.statusCode, 401);
});

test('requireWebhookToken: acepta token válido y rechaza si env.webhookToken está vacío', async () => {
  const original = env.webhookToken;
  try {
    env.webhookToken = 'valid-secret-123';
    const ok = await runMiddleware({ 'x-webhook-token': 'valid-secret-123' });
    assert.equal(ok, null);

    env.webhookToken = '';
    const errEmptyConfigured = await runMiddleware({ 'x-webhook-token': 'valid-secret-123' });
    assert.equal(errEmptyConfigured.statusCode, 401);
  } finally {
    env.webhookToken = original;
  }
});
