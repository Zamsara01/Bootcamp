const { getPool } = require('../config/database');

const Seguimiento = {
  async create(idCotizacion, autorizaSeguimiento, dbClient) {
    await dbClient.query(
      `INSERT INTO seguimiento (id_cotizacion, autoriza_seguimiento, baja, mensajes_enviados)
       VALUES ($1, $2, FALSE, 0)`,
      [idCotizacion, autorizaSeguimiento]
    );
  },

  async findAllDetailed(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT s.*, c.cliente_nombre, c.cliente_correo, c.sku, c.estado AS estado_cotizacion,
             c.fecha_solicitud, c.hora_respuesta, c.motivo_cierre
      FROM seguimiento s
      JOIN cotizaciones c ON c.id_cotizacion = s.id_cotizacion
      ORDER BY s.actualizado_en DESC
    `);
    return rows;
  },

  async findPendingCandidates(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT
        s.id_cotizacion,
        s.mensajes_enviados,
        s.ultimo_envio,
        c.cliente_nombre,
        c.cliente_correo,
        c.sku,
        c.estado,
        c.motivo_cierre,
        c.fecha_solicitud,
        c.hora_respuesta,
        CASE
          WHEN c.estado = 'Ganada' AND s.mensajes_enviados = 0 THEN 'encuesta'
          WHEN c.estado = 'Perdida' AND LOWER(COALESCE(c.motivo_cierre, '')) LIKE '%precio%' AND s.mensajes_enviados < 2 THEN 'oferta'
          WHEN c.estado = 'Respondida' AND c.hora_respuesta < NOW() - INTERVAL '24 hours' AND s.mensajes_enviados < 2 THEN 'recordatorio'
          ELSE NULL
        END AS tipo_seguimiento
      FROM seguimiento s
      JOIN cotizaciones c ON c.id_cotizacion = s.id_cotizacion
      WHERE s.autoriza_seguimiento = TRUE
        AND s.baja = FALSE
        AND s.mensajes_enviados < 2
    `);
    return rows;
  },

  async findByIdForUpdate(idCotizacion, dbClient) {
    const { rows } = await dbClient.query(
      'SELECT * FROM seguimiento WHERE id_cotizacion = $1 FOR UPDATE',
      [idCotizacion]
    );
    return rows[0] || null;
  },

  async incrementSent(idCotizacion, tipoMensaje, dbClient) {
    const { rows } = await dbClient.query(
      `UPDATE seguimiento
       SET mensajes_enviados = mensajes_enviados + 1,
           ultimo_envio = NOW(),
           tipo_ultimo_mensaje = $1,
           actualizado_en = NOW()
       WHERE id_cotizacion = $2
       RETURNING *`,
      [tipoMensaje, idCotizacion]
    );
    return rows[0];
  },

  async setOptOut(idCotizacion, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `UPDATE seguimiento
       SET baja = TRUE, actualizado_en = NOW()
       WHERE id_cotizacion = $1
       RETURNING *`,
      [idCotizacion]
    );
    return rows[0] || null;
  },
};

module.exports = Seguimiento;
