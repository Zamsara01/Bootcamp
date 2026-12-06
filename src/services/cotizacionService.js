const { getPool } = require('../db/pool');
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

async function generateQuoteId(client) {
  const { rows } = await client.query(
    `SELECT COALESCE(MAX(SUBSTRING(id_cotizacion FROM '[0-9]+')::int), 96) + 1 AS next_num
     FROM cotizaciones`
  );
  const nextNum = rows[0].next_num || 97;
  return `COT-${String(nextNum).padStart(4, '0')}`;
}

async function createQuote(input, actor) {
  validateQuoteCompleteness(input);
  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const skuRes = await client.query(
      `SELECT p.sku, p.producto, p.precio_cop, i.stock_fisico, i.costo_promedio_cop
       FROM productos p
       JOIN inventario i ON i.sku = p.sku
       WHERE UPPER(p.sku) = UPPER($1)`,
      [String(input.sku).trim()]
    );
    if (skuRes.rows.length === 0) {
      throw new AppError(404, `SKU '${input.sku}' no encontrado`, 'SKU_NOT_FOUND');
    }

    const prod = skuRes.rows[0];
    const cantidad = Number(input.cantidad);
    const { values: policies } = await getPolicies(client);
    const tieneExistencias = hasSufficientStock(prod.stock_fisico, cantidad);
    const idCotizacion = await generateQuoteId(client);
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

    const { rows } = await client.query(
      `INSERT INTO cotizaciones (
        id_cotizacion, cliente_id, cliente_nombre, cliente_correo, sku, cantidad,
        tipo_cliente, canal, autorizacion_ley_1581, autoriza_seguimiento,
        tiene_existencias, precio_cotizado, descuento_aplicado, margen_calculado,
        vigencia_hasta, hora_respuesta, respondida_por, estado, creado_por, modificado_por
      ) VALUES (
        $1,$2,$3,$4,$5,$6,
        $7,$8,$9,$10,
        $11,$12,$13,$14,
        $15,$16,$17,$18,$19,$20
      ) RETURNING *`,
      [
        idCotizacion,
        input.cliente_id || null,
        String(input.cliente_nombre).trim(),
        String(input.cliente_correo).trim(),
        prod.sku,
        cantidad,
        String(input.tipo_cliente).trim(),
        String(input.canal).trim(),
        true,
        autorizaSeguimiento,
        tieneExistencias,
        precioCotizado,
        descuentoAplicado,
        margenCalculado,
        vigenciaHasta,
        horaRespuesta,
        respondidaPor,
        estado,
        actor.correo,
        actor.correo,
      ]
    );

    await client.query(
      `INSERT INTO seguimiento (id_cotizacion, autoriza_seguimiento, baja, mensajes_enviados)
       VALUES ($1, $2, FALSE, 0)`,
      [idCotizacion, autorizaSeguimiento]
    );

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'cotizaciones',
        entidadId: idCotizacion,
        accion: tieneExistencias ? 'CREATE_QUOTE_AUTO_RAMA_A' : 'CREATE_QUOTE_INBOX_RAMA_B',
        datosNuevos: rows[0],
      },
      client
    );

    await client.query('COMMIT');
    return sanitizeQuoteForRole(rows[0], actor.rol);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listQuotes({ estado } = {}, actor) {
  const pool = getPool();
  const conditions = [];
  const params = [];

  if (actor.rol === 'cliente') {
    params.push(actor.correo);
    conditions.push(`LOWER(c.cliente_correo) = LOWER($${params.length})`);
  }
  if (estado) {
    params.push(estado);
    conditions.push(`c.estado = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await pool.query(
    `SELECT c.*, p.producto AS nombre_producto, p.marca, i.stock_fisico
     FROM cotizaciones c
     JOIN productos p ON p.sku = c.sku
     JOIN inventario i ON i.sku = c.sku
     ${where}
     ORDER BY c.fecha_solicitud DESC`,
    params
  );

  return rows.map((r) => sanitizeQuoteForRole(r, actor.rol));
}

async function respondQuote(idCotizacion, { precio_cotizado, vigencia_dias, allowMarginOverride = false }, actor) {
  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const qRes = await client.query(
      `SELECT c.*, i.costo_promedio_cop
       FROM cotizaciones c
       JOIN inventario i ON i.sku = c.sku
       WHERE c.id_cotizacion = $1
       FOR UPDATE OF c`,
      [idCotizacion]
    );
    if (qRes.rows.length === 0) {
      throw new AppError(404, `Cotización '${idCotizacion}' no encontrada`, 'QUOTE_NOT_FOUND');
    }
    const quote = qRes.rows[0];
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

    if (margen < policies.margen_minimo) {
      if (!(allowMarginOverride && actor.rol === 'gerencia')) {
        const minPrice = calculateMinimumAllowedPrice(costo, policies.margen_minimo);
        throw new AppError(
          422,
          `Precio debajo del margen mínimo (${(policies.margen_minimo * 100).toFixed(0)}%). Mínimo: $${minPrice} COP`,
          'MARGIN_BELOW_MINIMUM',
          { precio_minimo_cop: minPrice }
        );
      }
    }

    const days = Number(vigencia_dias || policies.vigencia_dias);
    const vigenciaHasta = addCalendarDays(new Date(), days);

    const { rows } = await client.query(
      `UPDATE cotizaciones
       SET precio_cotizado = $1,
           margen_calculado = $2,
           vigencia_hasta = $3,
           hora_respuesta = COALESCE(hora_respuesta, NOW()),
           respondida_por = 'asesor',
           estado = 'Respondida',
           modificado_por = $4,
           modificado_en = NOW()
       WHERE id_cotizacion = $5
       RETURNING *`,
      [precio, margen, vigenciaHasta, actor.correo, idCotizacion]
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

    await client.query('COMMIT');
    return sanitizeQuoteForRole(rows[0], actor.rol);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function closeQuote(idCotizacion, { estado, motivo_cierre, allowExpiredOverride = false }, actor) {
  if (!['Ganada', 'Perdida'].includes(estado)) {
    throw new AppError(400, "estado debe ser 'Ganada' o 'Perdida'", 'INVALID_CLOSE_STATUS');
  }
  if (!motivo_cierre || !String(motivo_cierre).trim()) {
    throw new AppError(400, 'motivo_cierre es obligatorio al cerrar una cotización', 'MISSING_CLOSE_REASON');
  }

  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const qRes = await client.query(
      'SELECT * FROM cotizaciones WHERE id_cotizacion = $1 FOR UPDATE',
      [idCotizacion]
    );
    if (qRes.rows.length === 0) {
      throw new AppError(404, `Cotización '${idCotizacion}' no encontrada`, 'QUOTE_NOT_FOUND');
    }
    const quote = qRes.rows[0];
    if (quote.estado === 'Ganada' || quote.estado === 'Perdida') {
      throw new AppError(409, 'La cotización ya fue cerrada previamente', 'QUOTE_ALREADY_CLOSED');
    }

    if (estado === 'Ganada') {
      if (!quote.precio_cotizado || Number(quote.precio_cotizado) <= 0) {
        throw new AppError(422, 'No se puede cerrar como Ganada sin un precio cotizado confirmado', 'MISSING_QUOTED_PRICE');
      }
      if (isQuoteExpired(quote.vigencia_hasta)) {
        if (!(allowExpiredOverride && actor.rol === 'gerencia')) {
          throw new AppError(
            422,
            'La cotización está vencida; requiere autorización de gerencia para cerrarse como Ganada',
            'QUOTE_EXPIRED'
          );
        }
      }

      const invRes = await client.query(
        'SELECT stock_fisico FROM inventario WHERE sku = $1 FOR UPDATE',
        [quote.sku]
      );
      if (invRes.rows.length === 0) {
        throw new AppError(404, `Inventario no encontrado para SKU '${quote.sku}'`, 'INVENTORY_NOT_FOUND');
      }
      const stockActual = Number(invRes.rows[0].stock_fisico);
      if (!hasSufficientStock(stockActual, quote.cantidad)) {
        throw new AppError(
          409,
          `Stock físico insuficiente para '${quote.sku}': disponible ${stockActual}, requerido ${quote.cantidad}`,
          'INSUFFICIENT_STOCK'
        );
      }

      await client.query(
        'UPDATE inventario SET stock_fisico = stock_fisico - $1, actualizado_en = NOW() WHERE sku = $2',
        [quote.cantidad, quote.sku]
      );

      const ventaId = `V-${idCotizacion}`;
      await client.query(
        `INSERT INTO ventas (venta_id, cotizacion_id, fecha, cliente_id, sku, cantidad, valor_cop, origen)
         VALUES ($1, $2, CURRENT_DATE, $3, $4, $5, $6, 'operacion')`,
        [
          ventaId,
          idCotizacion,
          quote.cliente_id,
          quote.sku,
          quote.cantidad,
          Number(quote.precio_cotizado) * Number(quote.cantidad),
        ]
      );
    }

    const { rows } = await client.query(
      `UPDATE cotizaciones
       SET estado = $1,
           motivo_cierre = $2,
           modificado_por = $3,
           modificado_en = NOW()
       WHERE id_cotizacion = $4
       RETURNING *`,
      [estado, String(motivo_cierre).trim(), actor.correo, idCotizacion]
    );

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'cotizaciones',
        entidadId: idCotizacion,
        accion: estado === 'Ganada' ? 'CLOSE_WON' : 'CLOSE_LOST',
        datosAnteriores: { estado: quote.estado },
        datosNuevos: { estado, motivo_cierre: String(motivo_cierre).trim() },
      },
      client
    );

    await client.query('COMMIT');
    return sanitizeQuoteForRole(rows[0], actor.rol);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  validateQuoteCompleteness,
  createQuote,
  listQuotes,
  respondQuote,
  closeQuote,
};
