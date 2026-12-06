const crypto = require('crypto');
const { env } = require('../config/env');
const { AppError } = require('../utils/errors');

function requireWebhookToken(req, res, next) {
  const rawProvided = req.headers['x-webhook-token'];
  const provided = typeof rawProvided === 'string' ? rawProvided.trim() : '';
  const configured = typeof env.webhookToken === 'string' ? env.webhookToken.trim() : '';

  if (!configured || !provided) {
    return next(new AppError(401, 'Token de webhook requerido', 'WEBHOOK_AUTH_REQUIRED'));
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(configured);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new AppError(401, 'Token de webhook inválido', 'INVALID_WEBHOOK_TOKEN'));
  }

  return next();
}

module.exports = { requireWebhookToken };
