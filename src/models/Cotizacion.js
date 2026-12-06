const { getPool } = require('../config/database');

const Cotizacion = {
  async getNextId(dbClient) {
    const { rows } = await dbClient.query(
      `SELECT COALESCE(MAX(SUBSTRING(id_cotizacion FROM '[0-9]+')::int), 96) + 1 AS next_num
       FROM cotizaciones`
    );
    const nextNum = rows[0].next_num || 97;
    return `COT-${String(nextNum).padStart(4, '0')}`;
  },

  async create(data, dbClient) {
    const { rows } = await dbClient.query(
      `INSERT INTO cotizaciones (
        id_cotizacion, cliente_id, cliente_nombre, cliente_correo, sku, cantidad,
        tipo_cliente, canal, autorizacion_ley_1581, autoriza_seguimiento,
        tiene_existencias, precio_cotizado, descuento_aplicado, margen_calculado,
        vigencia_hasta, hora_respuesta, respondida_por, estado, creado_por, modificado_por
      ) VALUES (
        $1,$2,$3,$4,$5,$6,
        $7,$8,$9,$10,
        $11,$12,$13,$14,
        $15,$16,$17,$18,$19,$20
      ) RETURNING *`,
      [
        data.id_cotizacion,
        data.cliente_id,
        data.cliente_nombre,
        data.cliente_correo,
        data.sku,
        data.cantidad,
        data.tipo_cliente,
        data.canal,
        data.autorizacion_ley_1581,
        data.autoriza_seguimiento,
        data.tiene_existencias,
        data.precio_cotizado,
        data.descuento_aplicado,
        data.margen_calculado,
        data.vigencia_hasta,
        data.hora_respuesta,
        data.respondida_por,
        data.estado,
        data.creado_por,
        data.modificado_por,
      ]
    );
    return rows[0];
  },

  async findAll({ clienteCorreo, estado } = {}, dbClient = null) {
    const client = dbClient || getPool();
    const conditions = [];
    const params = [];

    if (clienteCorreo) {
      params.push(clienteCorreo);
      conditions.push(`LOWER(c.cliente_correo) = LOWER($${params.length})`);
    }
    if (estado) {
      params.push(estado);
      conditions.push(`c.estado = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await client.query(
      `SELECT c.*, p.producto AS nombre_producto, p.marca, i.stock_fisico
       FROM cotizaciones c
       JOIN productos p ON p.sku = c.sku
       JOIN inventario i ON i.sku = c.sku
       ${where}
       ORDER BY c.fecha_solicitud DESC`,
      params
    );
    return rows;
  },

  async findByIdWithCostForUpdate(idCotizacion, dbClient) {
    const { rows } = await dbClient.query(
      `SELECT c.*, i.costo_promedio_cop
       FROM cotizaciones c
       JOIN inventario i ON i.sku = c.sku
       WHERE c.id_cotizacion = $1
       FOR UPDATE OF c`,
      [idCotizacion]
    );
    return rows[0] || null;
  },

  async findByIdForUpdate(idCotizacion, dbClient) {
    const { rows } = await dbClient.query(
      'SELECT * FROM cotizaciones WHERE id_cotizacion = $1 FOR UPDATE',
      [idCotizacion]
    );
    return rows[0] || null;
  },

  async updateResponse(idCotizacion, { precio_cotizado, margen_calculado, vigencia_hasta, modificado_por }, dbClient) {
    const { rows } = await dbClient.query(
      `UPDATE cotizaciones
       SET precio_cotizado = $1,
           margen_calculado = $2,
           vigencia_hasta = $3,
           hora_respuesta = COALESCE(hora_respuesta, NOW()),
           respondida_por = 'asesor',
           estado = 'Respondida',
           modificado_por = $4,
           modificado_en = NOW()
       WHERE id_cotizacion = $5
       RETURNING *`,
      [precio_cotizado, margen_calculado, vigencia_hasta, modificado_por, idCotizacion]
    );
    return rows[0];
  },

  async updateAiDraft(idCotizacion, { urgencia, borrador_ia }, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `UPDATE cotizaciones
       SET urgencia = $1,
           borrador_ia = $2,
           modificado_por = 'make-gemini',
           modificado_en = NOW()
       WHERE id_cotizacion = $3
         AND estado = 'En bandeja'
       RETURNING id_cotizacion, estado, urgencia, borrador_ia`,
      [urgencia, borrador_ia, idCotizacion]
    );
    return rows[0] || null;
  },

  async closeQuote(idCotizacion, { estado, motivo_cierre, modificado_por }, dbClient) {
    const { rows } = await dbClient.query(
      `UPDATE cotizaciones
       SET estado = $1,
           motivo_cierre = $2,
           modificado_por = $3,
           modificado_en = NOW()
       WHERE id_cotizacion = $4
       RETURNING *`,
      [estado, motivo_cierre, modificado_por, idCotizacion]
    );
    return rows[0];
  },

  async saveCounterResponse(idCotizacion, { mensaje, modificado_por }, dbClient) {
    const { rows } = await dbClient.query(
      `UPDATE cotizaciones
       SET contrarespuesta_cliente = $1,
           fecha_contrarespuesta = NOW(),
           estado = 'En bandeja',
           modificado_por = $2,
           modificado_en = NOW()
       WHERE id_cotizacion = $3
       RETURNING *`,
      [mensaje, modificado_por, idCotizacion]
    );
    return rows[0];
  },

  async getHistoricalMetrics(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT
        COUNT(*)::int AS total,
        ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY horas_respuesta)::numeric, 2) AS mediana_horas_respuesta,
        COUNT(*) FILTER (WHERE estado = 'Ganada')::int AS ganadas,
        COUNT(*) FILTER (WHERE estado = 'Perdida')::int AS perdidas,
        ROUND(
          (COUNT(*) FILTER (WHERE estado = 'Ganada')::numeric /
           NULLIF(COUNT(*) FILTER (WHERE estado IN ('Ganada', 'Perdida')), 0)) * 100, 1
        ) AS tasa_cierre_pct,
        ROUND(
          (COUNT(*) FILTER (WHERE canal IS NOT NULL AND canal <> '')::numeric / NULLIF(COUNT(*), 0)) * 100, 1
        ) AS pct_con_canal
      FROM cotizaciones_historico
    `);
    return rows[0];
  },

  async getLiveMetrics(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE estado = 'En bandeja')::int AS en_bandeja,
        COUNT(*) FILTER (WHERE estado = 'Respondida')::int AS respondidas,
        ROUND(
          PERCENTILE_CONT(0.5) WITHIN GROUP (
            ORDER BY EXTRACT(EPOCH FROM (hora_respuesta - fecha_solicitud)) / 3600.0
          )::numeric, 4
        ) AS mediana_horas_respuesta,
        COUNT(*) FILTER (WHERE respondida_por = 'automatica')::int AS respuestas_automaticas,
        ROUND(
          (COUNT(*) FILTER (WHERE respondida_por = 'automatica')::numeric / NULLIF(COUNT(*), 0)) * 100, 1
        ) AS pct_respuestas_automaticas,
        COUNT(*) FILTER (WHERE estado = 'Ganada')::int AS ganadas,
        COUNT(*) FILTER (WHERE estado = 'Perdida')::int AS perdidas,
        ROUND(
          (COUNT(*) FILTER (WHERE estado = 'Ganada')::numeric /
           NULLIF(COUNT(*) FILTER (WHERE estado IN ('Ganada', 'Perdida')), 0)) * 100, 1
        ) AS tasa_cierre_pct,
        ROUND(
          (COUNT(*) FILTER (WHERE canal IS NOT NULL AND canal <> '')::numeric / NULLIF(COUNT(*), 0)) * 100, 1
        ) AS pct_con_canal
      FROM cotizaciones
    `);
    return rows[0];
  },

  async getConversionBySegment(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT
        tipo_cliente AS segmento,
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE estado = 'Ganada')::int AS ganadas,
        COUNT(*) FILTER (WHERE estado = 'Perdida')::int AS perdidas,
        ROUND(
          (COUNT(*) FILTER (WHERE estado = 'Ganada')::numeric /
           NULLIF(COUNT(*) FILTER (WHERE estado IN ('Ganada', 'Perdida')), 0)) * 100, 1
        ) AS tasa_cierre_pct
      FROM cotizaciones
      GROUP BY tipo_cliente
      ORDER BY total DESC
    `);
    return rows;
  },

  async getRecoveryAndFunnelMetrics(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM cotizaciones) AS solicitadas,
        (SELECT COUNT(*)::int FROM cotizaciones WHERE hora_respuesta IS NOT NULL) AS respondidas,
        (SELECT COUNT(*)::int FROM cotizaciones WHERE estado = 'Ganada') AS ganadas,
        (SELECT COUNT(*)::int FROM cotizaciones WHERE estado = 'Perdida') AS perdidas,
        (SELECT COUNT(*)::int FROM seguimiento s
         JOIN cotizaciones c ON c.id_cotizacion = s.id_cotizacion
         WHERE s.mensajes_enviados > 0 AND c.estado = 'Ganada') AS recuperadas_seguimiento,
        (SELECT COUNT(*)::int FROM seguimiento WHERE mensajes_enviados > 0) AS total_con_seguimiento
    `);
    return rows[0];
  },
};

module.exports = Cotizacion;
