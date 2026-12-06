const Producto = require('../models/Producto');
const IdentificacionAutoparte = require('../models/IdentificacionAutoparte');
const { AppError } = require('../utils/errors');
const { analyzeAutopartImage } = require('./ai/visionProvider');
const { recordAudit } = require('./auditService');

function norm(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function tokenize(text) {
  return norm(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
}

/**
 * Compara los atributos extraídos por visión multimodal contra el catálogo de CarSystem.
 * NOTA: `similitud_estimada` es un índice heurístico de coincidencia (0-100),
 * NO una probabilidad estadística de certeza.
 */
function matchAgainstBenchmark(aiResult, catalogProducts) {
  if (!aiResult || aiResult.estado_identificacion === 'no_reconocida') {
    return [];
  }

  const refVisible = norm(aiResult.referencia_visible);
  const marcaVisible = norm(aiResult.fabricante_visible);
  const catIA = norm(aiResult.categoria_automotriz);
  const queryTokens = new Set([
    ...tokenize(aiResult.nombre_pieza),
    ...tokenize(aiResult.tipo_componente),
    ...tokenize(aiResult.funcion_vehiculo),
    ...(Array.isArray(aiResult.caracteristicas_fisicas)
      ? aiResult.caracteristicas_fisicas.flatMap((c) => tokenize(c))
      : []),
    ...(Array.isArray(aiResult.vehiculos_compatibles)
      ? aiResult.vehiculos_compatibles.flatMap((v) => tokenize(v))
      : []),
  ]);

  const scored = catalogProducts.map((p) => {
    const matchedFeatures = [];
    let score = 0;

    const pSku = norm(p.sku);
    const pRef = norm(p.referencia_fabricante);
    const pMarca = norm(p.marca);
    const pCat = norm(p.categoria);

    // 1. Referencia exacta o parcial verificable (+50)
    if (refVisible && (refVisible === pSku || (pRef && (refVisible === pRef || pRef.includes(refVisible) || refVisible.includes(pRef))))) {
      score += 50;
      matchedFeatures.push(`Referencia coincidente (${p.referencia_fabricante || p.sku})`);
    }

    // 2. Marca / fabricante (+20)
    if (marcaVisible && pMarca && (pMarca.includes(marcaVisible) || marcaVisible.includes(pMarca))) {
      score += 20;
      matchedFeatures.push(`Marca coincidente (${p.marca})`);
    }

    // 3. Categoría automotriz (+15)
    if (catIA && pCat && (pCat.includes(catIA) || catIA.includes(pCat))) {
      score += 15;
      matchedFeatures.push(`Categoría (${p.categoria})`);
    }

    // 4. Solapamiento de características técnicas, nombre y compatibilidad (+15 máx)
    const prodTokens = new Set([
      ...tokenize(p.producto),
      ...tokenize(p.especificacion),
      ...tokenize(p.compatibilidad),
    ]);
    let overlap = 0;
    for (const tk of queryTokens) {
      if (prodTokens.has(tk)) overlap += 1;
    }
    if (overlap > 0) {
      const pts = Math.min(15, overlap * 5);
      score += pts;
      matchedFeatures.push(`${overlap} rasgo(s) técnico(s) compatible(s)`);
    }

    if (p.imagen_url) {
      matchedFeatures.push('Con fotografía de referencia en catálogo');
    }

    let nivelConfianza = 'incierta';
    if (refVisible && score >= 65) {
      nivelConfianza = 'confirmada';
    } else if (score >= 30) {
      nivelConfianza = 'coincidencia_probable';
    }

    return {
      sku: p.sku,
      producto: p.producto,
      marca: p.marca,
      referencia_fabricante: p.referencia_fabricante || null,
      categoria: p.categoria,
      imagen_referencia: p.imagen_url || null,
      disponible: Number(p.stock_fisico || 0) > 0,
      stock_fisico: Number(p.stock_fisico || 0),
      similitud_estimada: Math.min(100, score),
      coincidencias_caracteristicas: matchedFeatures,
      nivel_confianza: nivelConfianza,
    };
  });

  return scored
    .filter((item) => item.similitud_estimada > 0)
    .sort((a, b) => b.similitud_estimada - a.similitud_estimada)
    .slice(0, 5);
}

async function identifyAutopart(memoryImage, actor) {
  const aiResult = await analyzeAutopartImage({
    buffer: memoryImage.buffer,
    mimeType: memoryImage.mimeType,
  });

  const catalogProducts = await Producto.findAllFiltered({ includeInactive: false });
  const coincidencias = matchAgainstBenchmark(aiResult, catalogProducts);

  let estadoFinal = aiResult.estado_identificacion || 'incierta';
  if (!['confirmada', 'coincidencia_probable', 'incierta', 'no_reconocida'].includes(estadoFinal)) {
    estadoFinal = 'incierta';
  }
  if (coincidencias.length === 0 && estadoFinal === 'confirmada') {
    estadoFinal = 'incierta';
  }

  const saved = await IdentificacionAutoparte.create({
    usuario_correo: actor.correo,
    rol: actor.rol,
    imagen_nombre_original: memoryImage.originalName,
    estado_identificacion: estadoFinal,
    resultado_ia: aiResult,
    coincidencias,
  });

  await recordAudit({
    usuarioCorreo: actor.correo,
    rol: actor.rol,
    entidad: 'identificaciones_autopartes',
    entidadId: saved.id,
    accion: 'AI_IDENTIFY_AUTOPART',
    datosNuevos: {
      estado_identificacion: estadoFinal,
      total_coincidencias: coincidencias.length,
      top_sku: coincidencias[0]?.sku || null,
    },
  });

  return saved;
}

async function confirmIdentification(id, { decision, sku_confirmado }, actor) {
  if (!['confirmada', 'rechazada'].includes(decision)) {
    throw new AppError(400, "decision debe ser 'confirmada' o 'rechazada'", 'INVALID_DECISION');
  }

  const existing = await IdentificacionAutoparte.findById(id);
  if (!existing) {
    throw new AppError(404, 'Registro de identificación no encontrado', 'IDENTIFICATION_NOT_FOUND');
  }

  let validSku = null;
  if (decision === 'confirmada') {
    if (!sku_confirmado || !String(sku_confirmado).trim()) {
      throw new AppError(400, 'sku_confirmado es obligatorio al confirmar', 'MISSING_SKU');
    }
    const prod = await Producto.findBySku(String(sku_confirmado).trim());
    if (!prod || prod.activo === false) {
      throw new AppError(404, `Producto '${sku_confirmado}' no encontrado en catálogo`, 'PRODUCT_NOT_FOUND');
    }
    validSku = prod.sku;
  }

  const updated = await IdentificacionAutoparte.updateConfirmation(id, {
    sku_confirmado: validSku,
    confirmacion_usuario: decision,
    confirmada_por: actor.correo,
  });

  await recordAudit({
    usuarioCorreo: actor.correo,
    rol: actor.rol,
    entidad: 'identificaciones_autopartes',
    entidadId: id,
    accion: decision === 'confirmada' ? 'CONFIRM_AUTOPART_MATCH' : 'REJECT_AUTOPART_MATCH',
    datosNuevos: { decision, sku_confirmado: validSku },
  });

  return updated;
}

async function listIdentificationHistory(actor) {
  return IdentificacionAutoparte.listByUser({
    usuarioCorreo: actor.correo,
    rol: actor.rol,
  });
}

module.exports = {
  matchAgainstBenchmark,
  identifyAutopart,
  confirmIdentification,
  listIdentificationHistory,
};
