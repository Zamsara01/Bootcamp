const { AppError } = require('../utils/errors');

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Autenticación requerida', 'AUTH_REQUIRED'));
    }
    if (!allowedRoles.includes(req.user.rol)) {
      return next(
        new AppError(
          403,
          `Acceso denegado para el rol '${req.user.rol}'. Se requiere: ${allowedRoles.join(', ')}`,
          'FORBIDDEN_ROLE'
        )
      );
    }
    return next();
  };
}

/**
 * Control 2 (insumo-03): Solo gerencia ve costos, márgenes y diferencias de inventario.
 */
function sanitizeProductByRole(row, rol) {
  if (!row) return null;
  const base = {
    sku: row.sku,
    producto: row.producto,
    categoria: row.categoria,
    precio_cop: Number(row.precio_cop),
    marca: row.marca,
    referencia_fabricante: row.referencia_fabricante,
    compatibilidad: row.compatibilidad,
    especificacion: row.especificacion,
    garantia_meses: Number(row.garantia_meses),
    proveedor: row.proveedor,
    imagen_url: row.imagen_url || null,
    activo: row.activo !== false,
    actualizado_en: row.actualizado_en || null,
    disponible: Number(row.stock_fisico || 0) > 0,
    stock_fisico: Number(row.stock_fisico || 0),
  };

  if (row.relevancia_score !== undefined) {
    base.relevancia_score = Number(row.relevancia_score);
  }
  if (row.tipo_coincidencia !== undefined) {
    base.tipo_coincidencia = row.tipo_coincidencia;
  }
  if (row.terminos_coincidentes !== undefined) {
    base.terminos_coincidentes = row.terminos_coincidentes;
  }

  if (rol === 'gerencia') {
    const costo = Number(row.costo_promedio_cop || 0);
    const precio = Number(row.precio_cop || 0);
    const margenBruto = precio > 0 ? Number(((precio - costo) / precio).toFixed(4)) : 0;
    return {
      ...base,
      ubicacion: row.ubicacion,
      stock_registrado: Number(row.stock_registrado || 0),
      stock_minimo: Number(row.stock_minimo || 0),
      tiempo_reposicion_dias: Number(row.tiempo_reposicion_dias || 0),
      costo_promedio_cop: costo,
      margen_bruto: margenBruto,
      ultima_actualizacion_hoja: row.ultima_actualizacion_hoja,
      fecha_conteo_fisico: row.fecha_conteo_fisico,
    };
  }

  return base;
}

module.exports = { requireRole, sanitizeProductByRole };
