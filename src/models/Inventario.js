const { getPool } = require('../config/database');

const Inventario = {
  async findAllWithAlerts(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT i.sku, p.producto, p.categoria, p.marca, i.ubicacion,
             i.stock_registrado, i.stock_fisico,
             (i.stock_fisico - i.stock_registrado) AS diferencia,
             i.stock_minimo, i.tiempo_reposicion_dias,
             i.costo_promedio_cop, i.ultima_actualizacion_hoja,
             i.fecha_conteo_fisico, i.unidades_vendidas_jul_sep,
             (i.stock_fisico <= i.stock_minimo) AS alerta_stock_bajo
      FROM inventario i
      JOIN productos p ON p.sku = i.sku
      ORDER BY (i.stock_fisico <= i.stock_minimo) DESC, i.sku ASC
    `);
    return rows;
  },

  async findStockForUpdate(sku, dbClient) {
    const { rows } = await dbClient.query(
      'SELECT stock_fisico FROM inventario WHERE sku = $1 FOR UPDATE',
      [sku]
    );
    return rows[0] || null;
  },

  async decrementPhysicalStock(sku, cantidad, dbClient) {
    await dbClient.query(
      'UPDATE inventario SET stock_fisico = stock_fisico - $1, actualizado_en = NOW() WHERE sku = $2',
      [cantidad, sku]
    );
  },

  async getSummary(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT
        COUNT(*)::int AS total_productos,
        SUM(stock_registrado)::int AS total_stock_registrado,
        SUM(stock_fisico)::int AS total_stock_fisico,
        COUNT(*) FILTER (WHERE stock_fisico <= stock_minimo)::int AS productos_stock_bajo
      FROM inventario
    `);
    return rows[0];
  },

  async getLowStockAlerts(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT i.sku, p.producto, i.stock_fisico, i.stock_minimo
      FROM inventario i
      JOIN productos p ON p.sku = i.sku
      WHERE i.stock_fisico <= i.stock_minimo
      ORDER BY (i.stock_fisico - i.stock_minimo) ASC
    `);
    return rows;
  },
};

module.exports = Inventario;
