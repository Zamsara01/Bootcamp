const { getPool } = require('../config/database');

const Cliente = {
  async findAll(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query('SELECT * FROM clientes ORDER BY cliente_id ASC');
    return rows;
  },

  async findById(clienteId, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query('SELECT * FROM clientes WHERE cliente_id = $1', [clienteId]);
    return rows[0] || null;
  },

  async getProfileRelations(clienteId, dbClient = null) {
    const client = dbClient || getPool();
    const [interacciones, cotizaciones, ventas, pqr] = await Promise.all([
      client.query('SELECT * FROM interacciones WHERE cliente_id = $1 ORDER BY fecha DESC', [clienteId]),
      client.query('SELECT * FROM cotizaciones WHERE cliente_id = $1 ORDER BY fecha_solicitud DESC', [clienteId]),
      client.query('SELECT * FROM ventas WHERE cliente_id = $1 ORDER BY fecha DESC', [clienteId]),
      client.query('SELECT * FROM pqr WHERE cliente_id = $1 ORDER BY fecha DESC', [clienteId]),
    ]);
    return {
      interacciones: interacciones.rows,
      cotizaciones: cotizaciones.rows,
      ventas: ventas.rows,
      pqr: pqr.rows,
    };
  },

  async getNextId(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `SELECT COALESCE(MAX(SUBSTRING(cliente_id FROM '[0-9]+')::int), 0) + 1 AS next_num FROM clientes`
    );
    return `C${String(rows[0].next_num).padStart(3, '0')}`;
  },

  async create(data, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `INSERT INTO clientes (
        cliente_id, nombre, segmento, canal_preferido, ciudad, zona,
        fecha_registro, contacto, telefono, vehiculo_o_especialidad,
        condicion_pago, autoriza_tratamiento_datos, correo
      ) VALUES ($1,$2,$3,$4,$5,$6,CURRENT_DATE,$7,$8,$9,$10,$11,$12)
      RETURNING *`,
      [
        data.cliente_id,
        data.nombre,
        data.segmento,
        data.canal_preferido,
        data.ciudad,
        data.zona,
        data.contacto,
        data.telefono,
        data.vehiculo_o_especialidad,
        data.condicion_pago,
        data.autoriza_tratamiento_datos,
        data.correo,
      ]
    );
    return rows[0];
  },

  async update(clienteId, data, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `UPDATE clientes
       SET nombre = COALESCE($1, nombre),
           segmento = COALESCE($2, segmento),
           canal_preferido = COALESCE($3, canal_preferido),
           ciudad = COALESCE($4, ciudad),
           telefono = COALESCE($5, telefono),
           condicion_pago = COALESCE($6, condicion_pago),
           correo = COALESCE($7, correo)
       WHERE cliente_id = $8
       RETURNING *`,
      [
        data.nombre || null,
        data.segmento || null,
        data.canal_preferido || null,
        data.ciudad || null,
        data.telefono || null,
        data.condicion_pago || null,
        data.correo || null,
        clienteId,
      ]
    );
    return rows[0] || null;
  },

  async getPortfolioBySegment(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT
        c.segmento,
        COUNT(DISTINCT c.cliente_id)::int AS clientes,
        COALESCE(SUM(v.valor_cop), 0)::numeric AS total_ventas_cop,
        MAX(v.fecha) AS ultima_compra,
        (MAX(v.fecha) + CASE
          WHEN LOWER(c.segmento) LIKE '%taller%' THEN INTERVAL '30 days'
          WHEN LOWER(c.segmento) LIKE '%flota%' THEN INTERVAL '45 days'
          ELSE INTERVAL '90 days'
        END)::date AS proxima_recompra
      FROM clientes c
      LEFT JOIN ventas v ON v.cliente_id = c.cliente_id
      GROUP BY c.segmento
      ORDER BY total_ventas_cop DESC
    `);
    return rows;
  },

  async getGeneralCounts(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM clientes) AS total_clientes,
        (SELECT COUNT(*)::int FROM ventas) AS total_ventas,
        (SELECT COALESCE(SUM(valor_cop), 0)::numeric FROM ventas) AS valor_total_ventas_cop,
        (SELECT COUNT(*)::int FROM pqr WHERE estado <> 'Cerrada') AS pqr_abiertas
    `);
    return rows[0];
  },
};

module.exports = Cliente;
