const { getPool } = require('../db/pool');
const { AppError } = require('../utils/errors');
const { recordAudit } = require('./auditService');

const DEFAULT_POLICIES = {
  vigencia_dias: 15,
  margen_minimo: 0.2,
  regla_existencias: 'stock_fisico >= cantidad_solicitada',
};

function calculateGrossMargin(precioUnitario, costoUnitario) {
  const precio = Number(precioUnitario);
  const costo = Number(costoUnitario);
  if (!Number.isFinite(precio) || precio <= 0) {
    return 0;
  }
  return Number(((precio - costo) / precio).toFixed(4));
}

function calculateMinimumAllowedPrice(costoUnitario, margenMinimo) {
  const costo = Number(costoUnitario);
  const margen = Number(margenMinimo);
  if (margen >= 1 || margen < 0) {
    throw new AppError(400, 'Margen mínimo inválido (debe estar entre 0 y < 1)', 'INVALID_MARGIN_POLICY');
  }
  return Math.ceil(costo / (1 - margen));
}

function calculateDiscountedPrice(precioBase, porcentajeDescuento) {
  const base = Number(precioBase);
  const desc = Number(porcentajeDescuento || 0);
  return Math.round(base * (1 - desc / 100));
}

function addCalendarDays(dateInput, days) {
  const d = new Date(dateInput);
  d.setUTCDate(d.getUTCDate() + Number(days));
  return d.toISOString().slice(0, 10);
}

function isQuoteExpired(vigenciaHasta, referenceDate = new Date()) {
  if (!vigenciaHasta) return false;
  const expiry = new Date(`${String(vigenciaHasta).slice(0, 10)}T23:59:59.999Z`);
  return referenceDate > expiry;
}

function hasSufficientStock(stockFisico, cantidadSolicitada) {
  return Number(stockFisico) >= Number(cantidadSolicitada);
}

async function getPolicies(dbClient = null) {
  const client = dbClient || getPool();
  const { rows } = await client.query(
    'SELECT clave, valor, descripcion, actualizado_por, actualizado_en FROM configuracion_negocio ORDER BY clave'
  );
  const map = { ...DEFAULT_POLICIES };
  for (const r of rows) {
    if (r.clave === 'vigencia_dias') map.vigencia_dias = Number(r.valor);
    else if (r.clave === 'margen_minimo') map.margen_minimo = Number(r.valor);
    else map[r.clave] = r.valor;
  }
  return { values: map, items: rows };
}

async function updatePolicy(clave, valor, actor, dbClient = null) {
  const client = dbClient || getPool();
  if (clave === 'vigencia_dias') {
    const num = Number(valor);
    if (!Number.isInteger(num) || num < 1 || num > 365) {
      throw new AppError(400, 'vigencia_dias debe ser un entero entre 1 y 365', 'INVALID_POLICY_VALUE');
    }
  } else if (clave === 'margen_minimo') {
    const num = Number(valor);
    if (!Number.isFinite(num) || num < 0 || num >= 0.95) {
      throw new AppError(400, 'margen_minimo debe estar entre 0 y 0.95', 'INVALID_POLICY_VALUE');
    }
  } else {
    throw new AppError(400, `Política '${clave}' no editable`, 'UNKNOWN_POLICY');
  }

  const prevRes = await client.query(
    'SELECT clave, valor FROM configuracion_negocio WHERE clave = $1',
    [clave]
  );
  if (prevRes.rows.length === 0) {
    throw new AppError(404, `Política '${clave}' no encontrada`, 'POLICY_NOT_FOUND');
  }

  const anterior = prevRes.rows[0].valor;
  const { rows } = await client.query(
    `UPDATE configuracion_negocio
     SET valor = $1, actualizado_por = $2, actualizado_en = NOW()
     WHERE clave = $3
     RETURNING clave, valor, descripcion, actualizado_por, actualizado_en`,
    [String(valor), actor.correo, clave]
  );

  await recordAudit(
    {
      usuarioCorreo: actor.correo,
      rol: actor.rol,
      entidad: 'configuracion_negocio',
      entidadId: clave,
      accion: 'UPDATE_POLICY',
      datosAnteriores: { valor: anterior },
      datosNuevos: { valor: String(valor) },
    },
    client
  );

  return rows[0];
}

async function getDiscounts(dbClient = null) {
  const client = dbClient || getPool();
  const { rows } = await client.query(
    'SELECT tipo_cliente, porcentaje_descuento, activo, actualizado_por, actualizado_en FROM descuentos_tipo_cliente ORDER BY tipo_cliente'
  );
  return rows;
}

async function getDiscountForClientType(tipoCliente, dbClient = null) {
  const client = dbClient || getPool();
  const { rows } = await client.query(
    `SELECT porcentaje_descuento
     FROM descuentos_tipo_cliente
     WHERE LOWER(tipo_cliente) = LOWER($1) AND activo = TRUE`,
    [tipoCliente]
  );
  return rows.length > 0 ? Number(rows[0].porcentaje_descuento) : 0;
}

async function upsertDiscount(tipoCliente, porcentajeDescuento, activo, actor, dbClient = null) {
  const client = dbClient || getPool();
  const pct = Number(porcentajeDescuento);
  if (!tipoCliente || !String(tipoCliente).trim()) {
    throw new AppError(400, 'tipo_cliente es obligatorio', 'INVALID_CLIENT_TYPE');
  }
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    throw new AppError(400, 'porcentaje_descuento debe estar entre 0 y 100', 'INVALID_DISCOUNT');
  }

  const prev = await client.query(
    'SELECT tipo_cliente, porcentaje_descuento, activo FROM descuentos_tipo_cliente WHERE tipo_cliente = $1',
    [tipoCliente.trim()]
  );

  const { rows } = await client.query(
    `INSERT INTO descuentos_tipo_cliente (tipo_cliente, porcentaje_descuento, activo, actualizado_por, actualizado_en)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (tipo_cliente)
     DO UPDATE SET porcentaje_descuento = EXCLUDED.porcentaje_descuento,
                   activo = EXCLUDED.activo,
                   actualizado_por = EXCLUDED.actualizado_por,
                   actualizado_en = NOW()
     RETURNING tipo_cliente, porcentaje_descuento, activo, actualizado_por, actualizado_en`,
    [tipoCliente.trim(), pct, activo !== false, actor.correo]
  );

  await recordAudit(
    {
      usuarioCorreo: actor.correo,
      rol: actor.rol,
      entidad: 'descuentos_tipo_cliente',
      entidadId: tipoCliente.trim(),
      accion: prev.rows.length > 0 ? 'UPDATE_DISCOUNT' : 'CREATE_DISCOUNT',
      datosAnteriores: prev.rows[0] || null,
      datosNuevos: rows[0],
    },
    client
  );

  return rows[0];
}

module.exports = {
  DEFAULT_POLICIES,
  calculateGrossMargin,
  calculateMinimumAllowedPrice,
  calculateDiscountedPrice,
  addCalendarDays,
  isQuoteExpired,
  hasSufficientStock,
  getPolicies,
  updatePolicy,
  getDiscounts,
  getDiscountForClientType,
  upsertDiscount,
};
