const { Pool } = require('pg');
const { env } = require('../config/env');

let pool;

function getPool() {
  if (!pool) {
    pool = new Pool({
      ...env.database,
      max: Number(process.env.PG_POOL_MAX || 10),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
  }
  return pool;
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { getPool, closePool };
