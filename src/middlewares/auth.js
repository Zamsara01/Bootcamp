const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { AppError } = require('../utils/errors');

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function authenticate(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return next(new AppError(401, 'Autenticación requerida', 'AUTH_REQUIRED'));
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    req.user = {
      id: payload.sub,
      correo: payload.correo,
      nombre: payload.nombre,
      rol: payload.rol,
    };
    return next();
  } catch (err) {
    return next(new AppError(401, 'Token inválido o expirado', 'INVALID_TOKEN'));
  }
}

module.exports = { authenticate, extractToken };
