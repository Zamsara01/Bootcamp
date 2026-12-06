const crypto = require('crypto');
const { env } = require('../config/env');
const { AppError } = require('../utils/errors');

function requireWebhookToken(req, res, next) {
  const provided = req.headers['x-webhook-token'];
  if (!provided || !env.webhookToken) {
    return next(new AppError(401, 'Token de webhook requerido', 'WEBHOOK_AUTH_REQUIRED'));
  }

  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(env.webhookToken));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new AppError(401, 'Token de webhook inválido', 'INVALID_WEBHOOK_TOKEN'));
  }

  return next();
}

module.exports = { requireWebhookToken };
