const { getPool } = require('../config/database');
const { SEARCH_WEIGHTS } = require('../services/searchQueryService');

const Producto = {
  async findAllFiltered(
    { marca, categoria, compatibilidad, q, searchCtx = null, includeInactive = false, limit = null, offset = 0 } = {},
    dbClient = null
  ) {
    const client = dbClient || getPool();
    const conditions = [];
    const params = [];

    if (!includeInactive) {
      conditions.push('p.activo = TRUE');
    }
    if (marca) {
      params.push(`%${marca.trim()}%`);
      conditions.push(`unaccent(p.marca) ILIKE unaccent($${params.length})`);
    }
    if (categoria) {
      params.push(`%${categoria.trim()}%`);
      conditions.push(`unaccent(p.categoria) ILIKE unaccent($${params.length})`);
    }
    if (compatibilidad) {
      params.push(`%${compatibilidad.trim()}%`);
      conditions.push(`unaccent(COALESCE(p.compatibilidad, '')) ILIKE unaccent($${params.length})`);
    }

    let scoreExpr = '0::numeric';
    let orderExpr = 'p.sku ASC';

    if (searchCtx && searchCtx.cleanQuery) {
      params.push(searchCtx.cleanQuery);
      const qIdx = params.length;

      params.push(`%${searchCtx.cleanQuery}%`);
      const qLikeIdx = params.length;

      params.push(searchCtx.tokens);
      const tokensIdx = params.length;

      params.push(searchCtx.singularTokens || searchCtx.tokens);
      const singIdx = params.length;

      params.push(searchCtx.expandedTerms);
      const expIdx = params.length;

      const blobExpr = `unaccent(lower(
        p.sku || ' ' || COALESCE(p.referencia_fabricante, '') || ' ' ||
        p.producto || ' ' || p.marca || ' ' || p.categoria || ' ' ||
        COALESCE(p.compatibilidad, '') || ' ' || COALESCE(p.especificacion, '')
      ))`;

      const simExpr = `GREATEST(
        similarity(unaccent(lower(p.producto)), unaccent($${qIdx})),
        similarity(unaccent(lower(p.marca)), unaccent($${qIdx})),
        similarity(unaccent(lower(COALESCE(p.referencia_fabricante, ''))), unaccent($${qIdx})),
        word_similarity(unaccent($${qIdx}), unaccent(lower(p.producto)))
      )`;

      scoreExpr = `(
        CASE WHEN unaccent(lower(p.sku)) = unaccent($${qIdx})
               OR unaccent(lower(COALESCE(p.referencia_fabricante, ''))) = unaccent($${qIdx})
             THEN ${SEARCH_WEIGHTS.EXACT_SKU_REF} ELSE 0 END
        + CASE WHEN unaccent(lower(p.producto)) = unaccent($${qIdx})
               THEN ${SEARCH_WEIGHTS.EXACT_NAME} ELSE 0 END
        + CASE WHEN unaccent(lower(p.marca)) = unaccent($${qIdx})
               THEN ${SEARCH_WEIGHTS.EXACT_BRAND} ELSE 0 END
        + CASE WHEN array_length($${tokensIdx}::text[], 1) > 0
                AND NOT EXISTS (
                  SELECT 1 FROM unnest($${tokensIdx}::text[], $${singIdx}::text[]) AS t(tk, sing)
                  WHERE ${blobExpr} NOT LIKE '%' || t.tk || '%'
                    AND ${blobExpr} NOT LIKE '%' || t.sing || '%'
                )
               THEN ${SEARCH_WEIGHTS.PARTIAL_NAME_ALL_TOKENS} ELSE 0 END
        + CASE WHEN ${blobExpr} LIKE unaccent($${qLikeIdx})
               THEN ${SEARCH_WEIGHTS.PARTIAL_FIELD_FRAGMENT} ELSE 0 END
        + CASE WHEN ${simExpr} >= 0.22
               THEN ROUND((${simExpr} * ${SEARCH_WEIGHTS.TRGM_MAX})::numeric, 2) ELSE 0 END
        + LEAST(${SEARCH_WEIGHTS.SEMANTIC_MAX}, (
            SELECT COALESCE(COUNT(*), 0) * ${SEARCH_WEIGHTS.SEMANTIC_PER_TERM}
            FROM unnest($${expIdx}::text[]) AS syn
            WHERE ${blobExpr} LIKE '%' || syn || '%'
          ))
      )`;

      conditions.push(`${scoreExpr} >= ${SEARCH_WEIGHTS.MIN_THRESHOLD}`);
      orderExpr = `relevancia_score DESC, p.sku ASC`;
    } else if (q) {
      params.push(`%${q.trim()}%`);
      conditions.push(
        `(p.sku ILIKE $${params.length} OR p.producto ILIKE $${params.length} OR p.marca ILIKE $${params.length} OR p.compatibilidad ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    let limitOffset = '';
    if (limit !== null && Number(limit) > 0) {
      params.push(Number(limit));
      const limIdx = params.length;
      params.push(Math.max(0, Number(offset) || 0));
      const offIdx = params.length;
      limitOffset = `LIMIT $${limIdx} OFFSET $${offIdx}`;
    }

    const { rows } = await client.query(
      `SELECT p.*, i.ubicacion, i.stock_registrado, i.stock_fisico, i.stock_minimo,
              i.tiempo_reposicion_dias, i.costo_promedio_cop, i.ultima_actualizacion_hoja, i.fecha_conteo_fisico,
              ${scoreExpr} AS relevancia_score
       FROM productos p
       LEFT JOIN inventario i ON i.sku = p.sku
       ${whereClause}
       ORDER BY ${orderExpr}
       ${limitOffset}`,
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
