const { getPool } = require('../db/pool');
const { AppError } = require('../utils/errors');
const { sanitizeProductByRole } = require('../middlewares/rbac');
const {
  getPolicies,
  calculateGrossMargin,
  calculateMinimumAllowedPrice,
} = require('./policyService');
const { recordAudit } = require('./auditService');

async function listProducts({ marca, categoria, compatibilidad, q } = {}, rol) {
  const pool = getPool();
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
  const { rows } = await pool.query(
    `SELECT p.*, i.ubicacion, i.stock_registrado, i.stock_fisico, i.stock_minimo,
            i.tiempo_reposicion_dias, i.costo_promedio_cop, i.ultima_actualizacion_hoja, i.fecha_conteo_fisico
     FROM productos p
     LEFT JOIN inventario i ON i.sku = p.sku
     ${whereClause}
     ORDER BY p.sku ASC`,
    params
  );

  return rows.map((r) => sanitizeProductByRole(r, rol));
}

async function getProductBySku(sku, rol) {
  const pool = getPool();
  const { rows } = await pool.query(
    `SELECT p.*, i.ubicacion, i.stock_registrado, i.stock_fisico, i.stock_minimo,
            i.tiempo_reposicion_dias, i.costo_promedio_cop, i.ultima_actualizacion_hoja, i.fecha_conteo_fisico
     FROM productos p
     LEFT JOIN inventario i ON i.sku = p.sku
     WHERE UPPER(p.sku) = UPPER($1)`,
    [sku]
  );

  if (rows.length === 0) {
    throw new AppError(404, `Producto '${sku}' no encontrado`, 'PRODUCT_NOT_FOUND');
  }
  return sanitizeProductByRole(rows[0], rol);
}

async function updateProductPrice(sku, nuevoPrecio, { allowMarginOverride = false } = {}, actor) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT p.sku, p.precio_cop, i.costo_promedio_cop
       FROM productos p
       JOIN inventario i ON i.sku = p.sku
       WHERE UPPER(p.sku) = UPPER($1)
       FOR UPDATE OF p`,
      [sku]
    );
    if (rows.length === 0) {
      throw new AppError(404, `Producto '${sku}' no encontrado`, 'PRODUCT_NOT_FOUND');
    }

    const precioNum = Number(nuevoPrecio);
    if (!Number.isFinite(precioNum) || precioNum <= 0) {
      throw new AppError(400, 'El precio debe ser mayor que 0', 'INVALID_PRICE');
    }

    const costo = Number(rows[0].costo_promedio_cop);
    const { values } = await getPolicies(client);
    const margen = calculateGrossMargin(precioNum, costo);
    if (margen < values.margen_minimo && !allowMarginOverride) {
      const minimoSugerido = calculateMinimumAllowedPrice(costo, values.margen_minimo);
      throw new AppError(
        422,
        `El precio viola el margen bruto mínimo (${(values.margen_minimo * 100).toFixed(0)}%). Precio mínimo permitido: $${minimoSugerido} COP`,
        'MARGIN_BELOW_MINIMUM',
        { margen_calculado: margen, margen_minimo: values.margen_minimo, precio_minimo_cop: minimoSugerido }
      );
    }

    const precioAnterior = Number(rows[0].precio_cop);
    await client.query(
      `UPDATE productos SET precio_cop = $1, actualizado_por = $2, actualizado_en = NOW() WHERE sku = $3`,
      [precioNum, actor.correo, rows[0].sku]
    );

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'productos',
        entidadId: rows[0].sku,
        accion: allowMarginOverride ? 'UPDATE_PRICE_OVERRIDE' : 'UPDATE_PRICE',
        datosAnteriores: { precio_cop: precioAnterior },
        datosNuevos: { precio_cop: precioNum, margen_bruto: margen },
      },
      client
    );

    await client.query('COMMIT');
    return await getProductBySku(rows[0].sku, actor.rol);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { listProducts, getProductBySku, updateProductPrice };
