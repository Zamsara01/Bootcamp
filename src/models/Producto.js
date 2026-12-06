const { getPool } = require('../config/database');

const Producto = {
  async findAllFiltered({ marca, categoria, compatibilidad, q, includeInactive = false } = {}, dbClient = null) {
    const client = dbClient || getPool();
    const conditions = [];
    const params = [];

    if (!includeInactive) {
      conditions.push('p.activo = TRUE');
    }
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
      `SELECT p.*, i.costo_promedio_cop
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
      `SELECT p.sku, p.producto, p.precio_cop, p.activo, i.stock_fisico, i.costo_promedio_cop
       FROM productos p
       JOIN inventario i ON i.sku = p.sku
       WHERE UPPER(p.sku) = UPPER($1)`,
      [sku]
    );
    return rows[0] || null;
  },

  async create(data, dbClient) {
    const { rows } = await dbClient.query(
      `INSERT INTO productos (
        sku, producto, categoria, precio_cop, marca, referencia_fabricante,
        compatibilidad, especificacion, garantia_meses, proveedor,
        imagen_url, imagen_nombre_original, activo, actualizado_por, actualizado_en
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
      RETURNING *`,
      [
        data.sku,
        data.producto,
        data.categoria,
        data.precio_cop,
        data.marca,
        data.referencia_fabricante,
        data.compatibilidad,
        data.especificacion,
        data.garantia_meses,
        data.proveedor,
        data.imagen_url || null,
        data.imagen_nombre_original || null,
        data.activo !== false,
        data.actualizado_por,
      ]
    );

    await dbClient.query(
      `INSERT INTO inventario (
        sku, ubicacion, stock_registrado, stock_fisico, stock_minimo,
        tiempo_reposicion_dias, costo_promedio_cop, actualizado_en
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
      [
        data.sku,
        data.ubicacion || 'Por asignar',
        Number(data.stock_fisico || 0),
        Number(data.stock_fisico || 0),
        Number(data.stock_minimo || 0),
        Number(data.tiempo_reposicion_dias || 3),
        Number(data.costo_promedio_cop || 0),
      ]
    );

    return rows[0];
  },

  async updateDetails(sku, data, updatedBy, dbClient) {
    const { rows } = await dbClient.query(
      `UPDATE productos
       SET producto = $1,
           categoria = $2,
           precio_cop = $3,
           marca = $4,
           referencia_fabricante = $5,
           compatibilidad = $6,
           especificacion = $7,
           garantia_meses = $8,
           proveedor = $9,
           activo = $10,
           actualizado_por = $11,
           actualizado_en = NOW()
       WHERE sku = $12
       RETURNING *`,
      [
        data.producto,
        data.categoria,
        data.precio_cop,
        data.marca,
        data.referencia_fabricante,
        data.compatibilidad,
        data.especificacion,
        data.garantia_meses,
        data.proveedor,
        data.activo,
        updatedBy,
        sku,
      ]
    );
    return rows[0];
  },

  async updatePrice(sku, precioCop, updatedBy, dbClient) {
    await dbClient.query(
      `UPDATE productos SET precio_cop = $1, actualizado_por = $2, actualizado_en = NOW() WHERE sku = $3`,
      [precioCop, updatedBy, sku]
    );
  },

  async updateImage(sku, { imagen_url, imagen_nombre_original }, updatedBy, dbClient) {
    const { rows } = await dbClient.query(
      `UPDATE productos
       SET imagen_url = $1,
           imagen_nombre_original = $2,
           actualizado_por = $3,
           actualizado_en = NOW()
       WHERE sku = $4
       RETURNING *`,
      [imagen_url, imagen_nombre_original, updatedBy, sku]
    );
    return rows[0];
  },
};

module.exports = Producto;
