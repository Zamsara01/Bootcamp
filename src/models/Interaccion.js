const { getPool } = require('../config/database');

const Interaccion = {
  async findAllDetailed(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT i.*, c.nombre AS nombre_cliente
      FROM interacciones i
      LEFT JOIN clientes c ON c.cliente_id = i.cliente_id
      ORDER BY i.fecha DESC NULLS LAST, i.interaccion_id DESC
    `);
    return rows;
  },

  async getNextId(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `SELECT COALESCE(MAX(SUBSTRING(interaccion_id FROM '[0-9]+')::int), 0) + 1 AS next_num FROM interacciones`
    );
    return `I${String(rows[0].next_num).padStart(4, '0')}`;
  },

  async create(data, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `INSERT INTO interacciones (
        interaccion_id, fecha, hora_entrada, canal, cliente_id, origen_contacto,
        campana_id, asesor_id, motivo, cotizacion_id, sku_consultado,
        minutos_primera_respuesta, minutos_envio_precio, resultado
      ) VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        data.interaccion_id,
        data.hora_entrada,
        data.canal,
        data.cliente_id,
        data.origen_contacto,
        data.campana_id,
        data.asesor_id,
        data.motivo,
        data.cotizacion_id,
        data.sku_consultado,
        data.minutos_primera_respuesta,
        data.minutos_envio_precio,
        data.resultado,
      ]
    );
    return rows[0];
  },
};

module.exports = Interaccion;
