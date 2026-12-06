const { getPool } = require('../config/database');

const WebhookEvento = {
  async findByKey(key, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      'SELECT respuesta FROM webhook_eventos WHERE idempotency_key = $1',
      [key]
    );
    return rows[0] || null;
  },

  async insertIfNotExists({ idempotencyKey, origen, endpoint, payload, respuesta }, dbClient = null) {
    const client = dbClient || getPool();
    await client.query(
      `INSERT INTO webhook_eventos (idempotency_key, origen, endpoint, payload, respuesta, estado)
       VALUES ($1, $2, $3, $4, $5, 'procesado')
       ON CONFLICT (idempotency_key) DO NOTHING`,
      [idempotencyKey, origen, endpoint, JSON.stringify(payload || {}), JSON.stringify(respuesta)]
    );
  },
};

module.exports = WebhookEvento;
