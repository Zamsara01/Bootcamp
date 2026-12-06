const Politica = require('../models/Politica');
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
  const rows = await Politica.getAllPolicies(dbClient);
  const map = { ...DEFAULT_POLICIES };
  for (const r of rows) {
    if (r.clave === 'vigencia_dias') map.vigencia_dias = Number(r.valor);
    else if (r.clave === 'margen_minimo') map.margen_minimo = Number(r.valor);
    else map[r.clave] = r.valor;
  }
  return { values: map, items: rows };
}

async function updatePolicy(clave, valor, actor, dbClient = null) {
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

  const prev = await Politica.getPolicyByKey(clave, dbClient);
  if (!prev) {
    throw new AppError(404, `Política '${clave}' no encontrada`, 'POLICY_NOT_FOUND');
  }

  const updated = await Politica.updatePolicyValue(clave, valor, actor.correo, dbClient);

  await recordAudit(
    {
      usuarioCorreo: actor.correo,
      rol: actor.rol,
      entidad: 'configuracion_negocio',
      entidadId: clave,
      accion: 'UPDATE_POLICY',
      datosAnteriores: { valor: prev.valor },
      datosNuevos: { valor: String(valor) },
    },
    dbClient
  );

  return updated;
}

async function getDiscounts(dbClient = null) {
  return Politica.getAllDiscounts(dbClient);
}

async function getDiscountForClientType(tipoCliente, dbClient = null) {
  return Politica.getActiveDiscountByClientType(tipoCliente, dbClient);
}

async function upsertDiscount(tipoCliente, porcentajeDescuento, activo, actor, dbClient = null) {
  const pct = Number(porcentajeDescuento);
  if (!tipoCliente || !String(tipoCliente).trim()) {
    throw new AppError(400, 'tipo_cliente es obligatorio', 'INVALID_CLIENT_TYPE');
  }
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    throw new AppError(400, 'porcentaje_descuento debe estar entre 0 y 100', 'INVALID_DISCOUNT');
  }

  const cleanType = tipoCliente.trim();
  const prev = await Politica.findDiscountByClientType(cleanType, dbClient);
  const updated = await Politica.upsertDiscount(cleanType, pct, activo !== false, actor.correo, dbClient);

  await recordAudit(
    {
      usuarioCorreo: actor.correo,
      rol: actor.rol,
      entidad: 'descuentos_tipo_cliente',
      entidadId: cleanType,
      accion: prev ? 'UPDATE_DISCOUNT' : 'CREATE_DISCOUNT',
      datosAnteriores: prev || null,
      datosNuevos: updated,
    },
    dbClient
  );

  return updated;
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
