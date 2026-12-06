const { getPool } = require('../config/database');

const Venta = {
  async findAllDetailed(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT v.*, p.producto AS nombre_producto, p.marca, c.nombre AS nombre_cliente, c.segmento
      FROM ventas v
      LEFT JOIN productos p ON p.sku = v.sku
      LEFT JOIN clientes c ON c.cliente_id = v.cliente_id
      ORDER BY v.fecha DESC, v.venta_id DESC
    `);
    return rows;
  },

  async create({ venta_id, cotizacion_id, cliente_id, sku, cantidad, valor_cop, origen = 'operacion' }, dbClient) {
    await dbClient.query(
      `INSERT INTO ventas (venta_id, cotizacion_id, fecha, cliente_id, sku, cantidad, valor_cop, origen)
       VALUES ($1, $2, CURRENT_DATE, $3, $4, $5, $6, $7)`,
      [venta_id, cotizacion_id, cliente_id, sku, cantidad, valor_cop, origen]
    );
  },
};

module.exports = Venta;
