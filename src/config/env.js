const path = require('path');
const dotenv = require('dotenv');
dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

function getDatabaseConfig() {
  if (process.env.DATABASE_URL) {
    return { connectionString: process.env.DATABASE_URL };
  }

  if (process.env.CLOUD_SQL_CONNECTION_NAME) {
    return {
      host: `/cloudsql/${process.env.CLOUD_SQL_CONNECTION_NAME}`,
      database: process.env.PGDATABASE || 'carsystem',
      user: process.env.PGUSER || 'carsystem',
      password: process.env.PGPASSWORD || '',
    };
  }

  return {
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'carsystem',
    user: process.env.PGUSER || 'carsystem',
    password: process.env.PGPASSWORD || 'carsystem_dev',
  };
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT || 8080),
  jwtSecret: (process.env.JWT_SECRET || '').trim() || (isProduction ? '' : 'dev-local-jwt-secret-change-in-prod'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  webhookToken: (process.env.WEBHOOK_TOKEN || '').trim() || (isProduction ? '' : 'dev-local-webhook-token-change-in-prod'),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  defaultTestPassword: process.env.DEFAULT_TEST_PASSWORD || 'Carsystem2026!',
  uploadDir: process.env.UPLOAD_DIR || path.resolve(__dirname, '../../storage/uploads'),
  maxImageSizeBytes: Number(process.env.MAX_IMAGE_SIZE_BYTES || 2 * 1024 * 1024),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  database: getDatabaseConfig(),
};

function validateEnv() {
  if (env.isProduction) {
    if (!env.jwtSecret) {
      throw new Error('JWT_SECRET es obligatorio en producción');
    }
    if (!env.webhookToken) {
      throw new Error('WEBHOOK_TOKEN es obligatorio en producción');
    }
    if (!process.env.DATABASE_URL && !process.env.CLOUD_SQL_CONNECTION_NAME) {
      throw new Error('DATABASE_URL o CLOUD_SQL_CONNECTION_NAME es obligatorio en producción');
    }
  }
}

module.exports = { env, validateEnv };
