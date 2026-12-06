const { getPool } = require('../config/database');

const PQR = {
  async findAllDetailed({ userEmail = null } = {}, dbClient = null) {
    const client = dbClient || getPool();
    const params = [];
    let whereClause = '';
    if (userEmail) {
      params.push(userEmail);
      whereClause = `WHERE LOWER(COALESCE(p.responsable, '')) = LOWER($1) OR LOWER(COALESCE(c.correo, '')) = LOWER($1)`;
    }
    const { rows } = await client.query(
      `SELECT p.*, c.nombre AS nombre_cliente
       FROM pqr p
       LEFT JOIN clientes c ON c.cliente_id = p.cliente_id
       ${whereClause}
       ORDER BY p.fecha DESC NULLS LAST, p.pqr_id DESC`,
      params
    );
    return rows;
  },

  async findById(pqrId, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query('SELECT * FROM pqr WHERE pqr_id = $1', [pqrId]);
    return rows[0] || null;
  },

  async getNextId(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `SELECT COALESCE(MAX(SUBSTRING(pqr_id FROM '[0-9]+')::int), 0) + 1 AS next_num FROM pqr`
    );
    return `PQR-${String(rows[0].next_num).padStart(2, '0')}`;
  },

  async create(data, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `INSERT INTO pqr (
        pqr_id, fecha, cliente_id, venta_id, cotizacion_id, sku,
        tipo, canal, descripcion, estado, dias_resolucion, responsable
      ) VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6, $7, $8, 'Abierta', NULL, $9)
      RETURNING *`,
      [
        data.pqr_id,
        data.cliente_id,
        data.venta_id,
        data.cotizacion_id,
        data.sku,
        data.tipo,
        data.canal,
        data.descripcion,
        data.responsable,
      ]
    );
    return rows[0];
  },

  async update(pqrId, { estado, dias_resolucion, responsable }, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `UPDATE pqr
       SET estado = COALESCE($1, estado),
           dias_resolucion = COALESCE($2, dias_resolucion),
           responsable = COALESCE($3, responsable)
       WHERE pqr_id = $4
       RETURNING *`,
      [estado || null, dias_resolucion, responsable, pqrId]
    );
    return rows[0] || null;
  },
};

module.exports = PQR;
