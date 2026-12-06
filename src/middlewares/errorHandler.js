const { env } = require('../config/env');

function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');

  if (statusCode >= 500) {
    console.error(
      JSON.stringify({
        level: 'error',
        timestamp: new Date().toISOString(),
        method: req.method,
        path: req.originalUrl,
        code,
        message: err.message,
      })
    );
  }

  const body = {
    error: {
      code,
      message: statusCode >= 500 && env.isProduction
        ? 'Error interno del servidor'
        : err.message,
    },
  };

  if (err.details) {
    body.error.details = err.details;
  }

  res.status(statusCode).json(body);
}

module.exports = { errorHandler };
