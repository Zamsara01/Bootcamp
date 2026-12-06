const { getPool } = require('../config/database');

const Producto = {
  async findAllFiltered({ marca, categoria, compatibilidad, q } = {}, dbClient = null) {
    const client = dbClient || getPool();
    const conditions = [];
    const params = [];

    if (marca) {
      params.push(`%${marca.trim()}%`);
      conditions.push(`p.marca ILIKE $${params.length}`);
    }
    if (categoria) {
      params.push(`%${categoria.trim()}%`);
      conditions.push(`p.categoria ILIKE $${params.length}`);
    }
    if (compatibilidad) {
      params.push(`%${compatibilidad.trim()}%`);
      conditions.push(`p.compatibilidad ILIKE $${params.length}`);
    }
    if (q) {
      params.push(`%${q.trim()}%`);
      conditions.push(
        `(p.sku ILIKE $${params.length} OR p.producto ILIKE $${params.length} OR p.marca ILIKE $${params.length} OR p.compatibilidad ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await client.query(
      `SELECT p.*, i.ubicacion, i.stock_registrado, i.stock_fisico, i.stock_minimo,
              i.tiempo_reposicion_dias, i.costo_promedio_cop, i.ultima_actualizacion_hoja, i.fecha_conteo_fisico
       FROM productos p
       LEFT JOIN inventario i ON i.sku = p.sku
       ${whereClause}
       ORDER BY p.sku ASC`,
      params
    );
    return rows;
  },

  async findBySku(sku, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `SELECT p.*, i.ubicacion, i.stock_registrado, i.stock_fisico, i.stock_minimo,
              i.tiempo_reposicion_dias, i.costo_promedio_cop, i.ultima_actualizacion_hoja, i.fecha_conteo_fisico
       FROM productos p
       LEFT JOIN inventario i ON i.sku = p.sku
       WHERE UPPER(p.sku) = UPPER($1)`,
      [sku]
    );
    return rows[0] || null;
  },

  async findForPriceUpdate(sku, dbClient) {
    const { rows } = await dbClient.query(
      `SELECT p.sku, p.precio_cop, i.costo_promedio_cop
       FROM productos p
       JOIN inventario i ON i.sku = p.sku
       WHERE UPPER(p.sku) = UPPER($1)
       FOR UPDATE OF p`,
      [sku]
    );
    return rows[0] || null;
  },

  async findWithInventoryBySku(sku, dbClient) {
    const { rows } = await dbClient.query(
      `SELECT p.sku, p.producto, p.precio_cop, i.stock_fisico, i.costo_promedio_cop
       FROM productos p
       JOIN inventario i ON i.sku = p.sku
       WHERE UPPER(p.sku) = UPPER($1)`,
      [sku]
    );
    return rows[0] || null;
  },

  async updatePrice(sku, precioCop, updatedBy, dbClient) {
    await dbClient.query(
      `UPDATE productos SET precio_cop = $1, actualizado_por = $2, actualizado_en = NOW() WHERE sku = $3`,
      [precioCop, updatedBy, sku]
    );
  },
};

module.exports = Producto;
