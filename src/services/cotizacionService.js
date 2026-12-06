const { withTransaction } = require('../config/database');
const Cotizacion = require('../models/Cotizacion');
const Producto = require('../models/Producto');
const Inventario = require('../models/Inventario');
const Venta = require('../models/Venta');
const Seguimiento = require('../models/Seguimiento');
const { AppError } = require('../utils/errors');
const {
  getPolicies,
  getDiscountForClientType,
  calculateGrossMargin,
  calculateMinimumAllowedPrice,
  calculateDiscountedPrice,
  addCalendarDays,
  isQuoteExpired,
  hasSufficientStock,
} = require('./policyService');
const { recordAudit } = require('./auditService');

function validateQuoteCompleteness(input) {
  const missing = [];
  if (!input.sku || !String(input.sku).trim()) missing.push('sku');
  if (!input.cantidad || Number(input.cantidad) <= 0 || !Number.isInteger(Number(input.cantidad))) {
    missing.push('cantidad (entero > 0)');
  }
  if (!input.cliente_nombre || !String(input.cliente_nombre).trim()) missing.push('cliente_nombre');
  if (!input.cliente_correo || !String(input.cliente_correo).trim()) missing.push('cliente_correo');
  if (!input.tipo_cliente || !String(input.tipo_cliente).trim()) missing.push('tipo_cliente');
  if (!input.canal || !String(input.canal).trim()) missing.push('canal');
  if (input.autorizacion_ley_1581 !== true) missing.push('autorizacion_ley_1581 (debe ser true)');

  if (missing.length > 0) {
    throw new AppError(
      400,
      `Solicitud incompleta. Campos obligatorios faltantes o inválidos: ${missing.join(', ')}`,
      'INCOMPLETE_QUOTE_REQUEST',
      { missing }
    );
  }
}

function sanitizeQuoteForRole(row, rol) {
  if (rol === 'gerencia') return row;
  const copy = { ...row };
  delete copy.margen_calculado;
  return copy;
}

async function createQuote(input, actor) {
  validateQuoteCompleteness(input);

  return withTransaction(async (client) => {
    const prod = await Producto.findWithInventoryBySku(String(input.sku).trim(), client);
    if (!prod) {
      throw new AppError(404, `SKU '${input.sku}' no encontrado`, 'SKU_NOT_FOUND');
    }

    const cantidad = Number(input.cantidad);
    const { values: policies } = await getPolicies(client);
    const tieneExistencias = hasSufficientStock(prod.stock_fisico, cantidad);
    const idCotizacion = await Cotizacion.getNextId(client);
    const autorizaSeguimiento = input.autoriza_seguimiento === true;

    let precioCotizado = null;
    let descuentoAplicado = 0;
    let margenCalculado = null;
    let vigenciaHasta = null;
    let horaRespuesta = null;
    let respondidaPor = null;
    let estado = 'En bandeja';

    if (tieneExistencias) {
      descuentoAplicado = await getDiscountForClientType(input.tipo_cliente, client);
      precioCotizado = calculateDiscountedPrice(prod.precio_cop, descuentoAplicado);
      const costo = Number(prod.costo_promedio_cop);
      margenCalculado = calculateGrossMargin(precioCotizado, costo);

      if (margenCalculado < policies.margen_minimo) {
        const minPrice = calculateMinimumAllowedPrice(costo, policies.margen_minimo);
        throw new AppError(
          422,
          `El descuento para '${input.tipo_cliente}' reduce el precio por debajo del margen mínimo (${(policies.margen_minimo * 100).toFixed(0)}%). Precio mínimo: $${minPrice} COP`,
          'MARGIN_BELOW_MINIMUM'
        );
      }

      vigenciaHasta = addCalendarDays(new Date(), policies.vigencia_dias);
      horaRespuesta = new Date().toISOString();
      respondidaPor = 'automatica';
      estado = 'Respondida';
    }

    const created = await Cotizacion.create(
      {
        id_cotizacion: idCotizacion,
        cliente_id: input.cliente_id || null,
        cliente_nombre: String(input.cliente_nombre).trim(),
        cliente_correo: String(input.cliente_correo).trim(),
        sku: prod.sku,
        cantidad,
        tipo_cliente: String(input.tipo_cliente).trim(),
        canal: String(input.canal).trim(),
        autorizacion_ley_1581: true,
        autoriza_seguimiento: autorizaSeguimiento,
        tiene_existencias: tieneExistencias,
        precio_cotizado: precioCotizado,
        descuento_aplicado: descuentoAplicado,
        margen_calculado: margenCalculado,
        vigencia_hasta: vigenciaHasta,
        hora_respuesta: horaRespuesta,
        respondida_por: respondidaPor,
        estado,
        creado_por: actor.correo,
        modificado_por: actor.correo,
      },
      client
    );

    await Seguimiento.create(idCotizacion, autorizaSeguimiento, client);

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'cotizaciones',
        entidadId: idCotizacion,
        accion: tieneExistencias ? 'CREATE_QUOTE_AUTO_RAMA_A' : 'CREATE_QUOTE_INBOX_RAMA_B',
        datosNuevos: created,
      },
      client
    );

    return sanitizeQuoteForRole(created, actor.rol);
  });
}

async function listQuotes({ estado } = {}, actor) {
  const rows = await Cotizacion.findAll({
    clienteCorreo: actor.rol === 'cliente' ? actor.correo : null,
    estado,
  });
  return rows.map((r) => sanitizeQuoteForRole(r, actor.rol));
}

async function respondQuote(idCotizacion, { precio_cotizado, vigencia_dias, allowMarginOverride = false }, actor) {
  return withTransaction(async (client) => {
    const quote = await Cotizacion.findByIdWithCostForUpdate(idCotizacion, client);
    if (!quote) {
      throw new AppError(404, `Cotización '${idCotizacion}' no encontrada`, 'QUOTE_NOT_FOUND');
    }
    if (quote.estado === 'Ganada' || quote.estado === 'Perdida') {
      throw new AppError(409, 'La cotización ya está cerrada', 'QUOTE_ALREADY_CLOSED');
    }

    const precio = Number(precio_cotizado);
    if (!Number.isFinite(precio) || precio <= 0) {
      throw new AppError(400, 'precio_cotizado debe ser mayor que 0', 'INVALID_PRICE');
    }

    const { values: policies } = await getPolicies(client);
    const costo = Number(quote.costo_promedio_cop);
    const margen = calculateGrossMargin(precio, costo);

    if (margen < policies.margen_minimo && !(allowMarginOverride && actor.rol === 'gerencia')) {
      const minPrice = calculateMinimumAllowedPrice(costo, policies.margen_minimo);
      throw new AppError(
        422,
        `Precio debajo del margen mínimo (${(policies.margen_minimo * 100).toFixed(0)}%). Mínimo: $${minPrice} COP`,
        'MARGIN_BELOW_MINIMUM',
        { precio_minimo_cop: minPrice }
      );
    }

    const days = Number(vigencia_dias || policies.vigencia_dias);
    const vigenciaHasta = addCalendarDays(new Date(), days);

    const updated = await Cotizacion.updateResponse(
      idCotizacion,
      {
        precio_cotizado: precio,
        margen_calculado: margen,
        vigencia_hasta: vigenciaHasta,
        modificado_por: actor.correo,
      },
      client
    );

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'cotizaciones',
        entidadId: idCotizacion,
        accion: 'RESPOND_QUOTE',
        datosAnteriores: { estado: quote.estado, precio_cotizado: quote.precio_cotizado },
        datosNuevos: { estado: 'Respondida', precio_cotizado: precio, vigencia_hasta: vigenciaHasta },
      },
      client
    );

    return sanitizeQuoteForRole(updated, actor.rol);
  });
}

async function closeQuote(idCotizacion, { estado, motivo_cierre, allowExpiredOverride = false }, actor) {
  if (!['Ganada', 'Perdida'].includes(estado)) {
    throw new AppError(400, "estado debe ser 'Ganada' o 'Perdida'", 'INVALID_CLOSE_STATUS');
  }
  if (!motivo_cierre || !String(motivo_cierre).trim()) {
    throw new AppError(400, 'motivo_cierre es obligatorio al cerrar una cotización', 'MISSING_CLOSE_REASON');
  }

  return withTransaction(async (client) => {
    const quote = await Cotizacion.findByIdForUpdate(idCotizacion, client);
    if (!quote) {
      throw new AppError(404, `Cotización '${idCotizacion}' no encontrada`, 'QUOTE_NOT_FOUND');
    }
    if (quote.estado === 'Ganada' || quote.estado === 'Perdida') {
      throw new AppError(409, 'La cotización ya fue cerrada previamente', 'QUOTE_ALREADY_CLOSED');
    }

    if (estado === 'Ganada') {
      if (!quote.precio_cotizado || Number(quote.precio_cotizado) <= 0) {
        throw new AppError(422, 'No se puede cerrar como Ganada sin un precio cotizado confirmado', 'MISSING_QUOTED_PRICE');
      }
      if (isQuoteExpired(quote.vigencia_hasta) && !(allowExpiredOverride && actor.rol === 'gerencia')) {
        throw new AppError(
          422,
          'La cotización está vencida; requiere autorización de gerencia para cerrarse como Ganada',
          'QUOTE_EXPIRED'
        );
      }

      const inv = await Inventario.findStockForUpdate(quote.sku, client);
      if (!inv) {
        throw new AppError(404, `Inventario no encontrado para SKU '${quote.sku}'`, 'INVENTORY_NOT_FOUND');
      }
      const stockActual = Number(inv.stock_fisico);
      if (!hasSufficientStock(stockActual, quote.cantidad)) {
        throw new AppError(
          409,
          `Stock físico insuficiente para '${quote.sku}': disponible ${stockActual}, requerido ${quote.cantidad}`,
          'INSUFFICIENT_STOCK'
        );
      }

      await Inventario.decrementPhysicalStock(quote.sku, quote.cantidad, client);
      await Venta.create(
        {
          venta_id: `V-${idCotizacion}`,
          cotizacion_id: idCotizacion,
          cliente_id: quote.cliente_id,
          sku: quote.sku,
          cantidad: quote.cantidad,
          valor_cop: Number(quote.precio_cotizado) * Number(quote.cantidad),
          origen: 'operacion',
        },
        client
      );
    }

    const cleanReason = String(motivo_cierre).trim();
    const updated = await Cotizacion.closeQuote(
      idCotizacion,
      { estado, motivo_cierre: cleanReason, modificado_por: actor.correo },
      client
    );

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'cotizaciones',
        entidadId: idCotizacion,
        accion: estado === 'Ganada' ? 'CLOSE_WON' : 'CLOSE_LOST',
        datosAnteriores: { estado: quote.estado },
        datosNuevos: { estado, motivo_cierre: cleanReason },
      },
      client
    );

    return sanitizeQuoteForRole(updated, actor.rol);
  });
}

async function counterRespondQuote(idCotizacion, { mensaje, precio_sugerido }, actor) {
  const cleanMsg = String(mensaje || '').trim();
  if (cleanMsg.length < 3 || cleanMsg.length > 1000) {
    throw new AppError(400, 'El mensaje de contrarrespuesta debe tener entre 3 y 1000 caracteres', 'INVALID_COUNTER_RESPONSE');
  }

  const precioSugeridoNum = precio_sugerido !== undefined && precio_sugerido !== null && precio_sugerido !== ''
    ? Number(precio_sugerido)
    : null;
  if (precioSugeridoNum !== null && (!Number.isFinite(precioSugeridoNum) || precioSugeridoNum <= 0)) {
    throw new AppError(400, 'precio_sugerido debe ser un número positivo', 'INVALID_SUGGESTED_PRICE');
  }

  const textoFinal = precioSugeridoNum !== null
    ? `${cleanMsg} (Precio sugerido por cliente: $${Math.round(precioSugeridoNum).toLocaleString('es-CO')} COP)`
    : cleanMsg;

  return withTransaction(async (client) => {
    const quote = await Cotizacion.findByIdForUpdate(idCotizacion, client);
    if (!quote) {
      throw new AppError(404, `Cotización '${idCotizacion}' no encontrada`, 'QUOTE_NOT_FOUND');
    }

    const isOwner =
      String(quote.cliente_correo || '').toLowerCase() === String(actor.correo || '').toLowerCase() ||
      String(quote.creado_por || '').toLowerCase() === String(actor.correo || '').toLowerCase();
    if (actor.rol === 'cliente' && !isOwner) {
      throw new AppError(403, 'No tienes permiso para contrarresponder esta cotización', 'FORBIDDEN_QUOTE_ACCESS');
    }
    if (quote.estado === 'Ganada' || quote.estado === 'Perdida') {
      throw new AppError(409, 'La cotización ya está cerrada y no admite contrarrespuestas', 'QUOTE_ALREADY_CLOSED');
    }
    if (quote.estado !== 'Respondida' && quote.estado !== 'En bandeja') {
      throw new AppError(409, 'Solo se puede contrarresponder una cotización respondida o en bandeja', 'INVALID_QUOTE_STATE');
    }

    const updated = await Cotizacion.saveCounterResponse(
      idCotizacion,
      { mensaje: textoFinal, modificado_por: actor.correo },
      client
    );

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'cotizaciones',
        entidadId: idCotizacion,
        accion: 'CLIENT_COUNTER_RESPONSE',
        datosAnteriores: { estado: quote.estado, contrarespuesta_cliente: quote.contrarespuesta_cliente || null },
        datosNuevos: { estado: updated.estado, contrarespuesta_cliente: textoFinal },
      },
      client
    );

    return sanitizeQuoteForRole(updated, actor.rol);
  });
}

module.exports = {
  validateQuoteCompleteness,
  createQuote,
  listQuotes,
  respondQuote,
  closeQuote,
  counterRespondQuote,
};
