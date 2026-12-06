const fs = require('fs');
const path = require('path');
const { env } = require('../config/env');
const { withTransaction } = require('../config/database');
const Producto = require('../models/Producto');
const { AppError } = require('../utils/errors');
const { sanitizeProductByRole } = require('../middlewares/rbac');
const { getPolicies, calculateGrossMargin, calculateMinimumAllowedPrice } = require('./policyService');
const { expandSearchQuery, classifyAndHighlightMatch } = require('./searchQueryService');
const { recordAudit } = require('./auditService');

function deleteStoredImageFile(imagenUrl) {
  if (!imagenUrl || typeof imagenUrl !== 'string') return;
  const filename = path.basename(imagenUrl);
  if (!filename) return;
  const filePath = path.join(env.uploadDir, 'productos', filename);
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // No interrumpir transacción si el archivo ya fue eliminado
    }
  }
}

async function listProducts(filters = {}, rol) {
  const includeInactive = rol === 'gerencia' && filters.includeInactive !== false;
  const searchCtx = filters.q ? expandSearchQuery(filters.q) : null;
  const rows = await Producto.findAllFiltered({
    ...filters,
    searchCtx,
    includeInactive,
  });

  return rows.map((r) => {
    const sanitized = sanitizeProductByRole(r, rol);
    if (searchCtx && searchCtx.cleanQuery) {
      const meta = classifyAndHighlightMatch(r, searchCtx, r.relevancia_score);
      sanitized.relevancia_score = meta.relevancia_score;
      sanitized.tipo_coincidencia = meta.tipo_coincidencia;
      sanitized.terminos_coincidentes = meta.terminos_coincidentes;
    }
    return sanitized;
  });
}

async function getProductBySku(sku, rol) {
  const row = await Producto.findBySku(sku);
  if (!row || (rol !== 'gerencia' && row.activo === false)) {
    throw new AppError(404, `Producto '${sku}' no encontrado`, 'PRODUCT_NOT_FOUND');
  }
  return sanitizeProductByRole(row, rol);
}

async function createProduct(input, actor) {
  const sku = String(input.sku || '').trim().toUpperCase();
  const producto = String(input.producto || '').trim();
  const categoria = String(input.categoria || '').trim();
  const marca = String(input.marca || '').trim();
  const precioNum = Number(input.precio_cop);
  const costoNum = actor.rol === 'gerencia' ? Number(input.costo_promedio_cop || 0) : 0;

  if (!sku || !producto || !categoria || !marca) {
    throw new AppError(400, 'sku, producto, categoria y marca son obligatorios', 'INVALID_PRODUCT');
  }
  if (!Number.isFinite(precioNum) || precioNum <= 0) {
    throw new AppError(400, 'precio_cop debe ser mayor que 0', 'INVALID_PRICE');
  }
  if (!Number.isFinite(costoNum) || costoNum < 0) {
    throw new AppError(400, 'costo_promedio_cop inválido', 'INVALID_COST');
  }

  const createdSku = await withTransaction(async (client) => {
    const existing = await Producto.findBySku(sku, client);
    if (existing) {
      throw new AppError(409, `El SKU '${sku}' ya existe`, 'DUPLICATE_SKU');
    }

    const { values } = await getPolicies(client);
    const margen = calculateGrossMargin(precioNum, costoNum);
    if (costoNum > 0 && margen < values.margen_minimo && !(input.allow_margin_override === true && actor.rol === 'gerencia')) {
      const minimoSugerido = calculateMinimumAllowedPrice(costoNum, values.margen_minimo);
      throw new AppError(
        422,
        `El precio viola el margen bruto mínimo (${(values.margen_minimo * 100).toFixed(0)}%). Precio mínimo permitido: $${minimoSugerido} COP`,
        'MARGIN_BELOW_MINIMUM',
        { margen_calculado: margen, margen_minimo: values.margen_minimo, precio_minimo_cop: minimoSugerido }
      );
    }

    const created = await Producto.create(
      {
        sku,
        producto,
        categoria,
        precio_cop: precioNum,
        marca,
        referencia_fabricante: input.referencia_fabricante ? String(input.referencia_fabricante).trim() : null,
        compatibilidad: input.compatibilidad ? String(input.compatibilidad).trim() : null,
        especificacion: input.especificacion ? String(input.especificacion).trim() : null,
        garantia_meses: Number(input.garantia_meses || 0),
        proveedor: input.proveedor ? String(input.proveedor).trim() : null,
        stock_fisico: Number(input.stock_fisico || 0),
        stock_minimo: Number(input.stock_minimo || 0),
        costo_promedio_cop: costoNum,
        ubicacion: input.ubicacion ? String(input.ubicacion).trim() : 'Por asignar',
        activo: input.activo !== false,
        actualizado_por: actor.correo,
      },
      client
    );

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'productos',
        entidadId: created.sku,
        accion: 'CREATE_PRODUCT',
        datosNuevos: created,
      },
      client
    );

    return created.sku;
  });

  return getProductBySku(createdSku, actor.rol);
}

async function updateProduct(sku, input, actor) {
  const updatedSku = await withTransaction(async (client) => {
    const prev = await Producto.findForPriceUpdate(sku, client);
    if (!prev) {
      throw new AppError(404, `Producto '${sku}' no encontrado`, 'PRODUCT_NOT_FOUND');
    }

    const nextData = {
      producto: input.producto !== undefined ? String(input.producto).trim() : prev.producto,
      categoria: input.categoria !== undefined ? String(input.categoria).trim() : prev.categoria,
      precio_cop: input.precio_cop !== undefined ? Number(input.precio_cop) : Number(prev.precio_cop),
      marca: input.marca !== undefined ? String(input.marca).trim() : prev.marca,
      referencia_fabricante:
        input.referencia_fabricante !== undefined
          ? String(input.referencia_fabricante || '').trim() || null
          : prev.referencia_fabricante,
      compatibilidad:
        input.compatibilidad !== undefined
          ? String(input.compatibilidad || '').trim() || null
          : prev.compatibilidad,
      especificacion:
        input.especificacion !== undefined
          ? String(input.especificacion || '').trim() || null
          : prev.especificacion,
      garantia_meses:
        input.garantia_meses !== undefined ? Number(input.garantia_meses) : Number(prev.garantia_meses || 0),
      proveedor:
        input.proveedor !== undefined ? String(input.proveedor || '').trim() || null : prev.proveedor,
      activo: input.activo !== undefined ? Boolean(input.activo) : prev.activo !== false,
    };

    if (!nextData.producto || !nextData.categoria || !nextData.marca) {
      throw new AppError(400, 'producto, categoria y marca no pueden quedar vacíos', 'INVALID_PRODUCT');
    }
    if (!Number.isFinite(nextData.precio_cop) || nextData.precio_cop <= 0) {
      throw new AppError(400, 'precio_cop debe ser mayor que 0', 'INVALID_PRICE');
    }

    const costo = Number(prev.costo_promedio_cop || 0);
    const { values } = await getPolicies(client);
    const margen = calculateGrossMargin(nextData.precio_cop, costo);
    if (costo > 0 && margen < values.margen_minimo && input.allow_margin_override !== true) {
      const minimoSugerido = calculateMinimumAllowedPrice(costo, values.margen_minimo);
      throw new AppError(
        422,
        `El precio viola el margen bruto mínimo (${(values.margen_minimo * 100).toFixed(0)}%). Precio mínimo permitido: $${minimoSugerido} COP`,
        'MARGIN_BELOW_MINIMUM',
        { margen_calculado: margen, margen_minimo: values.margen_minimo, precio_minimo_cop: minimoSugerido }
      );
    }

    const updated = await Producto.updateDetails(prev.sku, nextData, actor.correo, client);

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'productos',
        entidadId: prev.sku,
        accion: 'UPDATE_PRODUCT',
        datosAnteriores: {
          producto: prev.producto,
          categoria: prev.categoria,
          precio_cop: Number(prev.precio_cop),
          marca: prev.marca,
          referencia_fabricante: prev.referencia_fabricante,
          compatibilidad: prev.compatibilidad,
          especificacion: prev.especificacion,
          garantia_meses: prev.garantia_meses,
          proveedor: prev.proveedor,
          activo: prev.activo,
        },
        datosNuevos: nextData,
      },
      client
    );

    return updated.sku;
  });

  return getProductBySku(updatedSku, actor.rol);
}

async function updateProductPrice(sku, nuevoPrecio, { allowMarginOverride = false } = {}, actor) {
  return updateProduct(sku, { precio_cop: nuevoPrecio, allow_margin_override: allowMarginOverride }, actor);
}

async function setProductImage(sku, fileInfo, actor) {
  const { updatedSku, oldUrl } = await withTransaction(async (client) => {
    const prev = await Producto.findForPriceUpdate(sku, client);
    if (!prev) {
      deleteStoredImageFile(fileInfo.url);
      throw new AppError(404, `Producto '${sku}' no encontrado`, 'PRODUCT_NOT_FOUND');
    }

    const updated = await Producto.updateImage(
      prev.sku,
      { imagen_url: fileInfo.url, imagen_nombre_original: fileInfo.originalName },
      actor.correo,
      client
    );

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'productos',
        entidadId: prev.sku,
        accion: 'UPDATE_PRODUCT_IMAGE',
        datosAnteriores: { imagen_url: prev.imagen_url },
        datosNuevos: { imagen_url: updated.imagen_url, imagen_nombre_original: fileInfo.originalName },
      },
      client
    );

    return { updatedSku: updated.sku, oldUrl: prev.imagen_url };
  });

  if (oldUrl && oldUrl !== fileInfo.url) {
    deleteStoredImageFile(oldUrl);
  }
  return getProductBySku(updatedSku, actor.rol);
}

async function removeProductImage(sku, actor) {
  const { updatedSku, oldUrl } = await withTransaction(async (client) => {
    const prev = await Producto.findForPriceUpdate(sku, client);
    if (!prev) {
      throw new AppError(404, `Producto '${sku}' no encontrado`, 'PRODUCT_NOT_FOUND');
    }

    const updated = await Producto.updateImage(
      prev.sku,
      { imagen_url: null, imagen_nombre_original: null },
      actor.correo,
      client
    );

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'productos',
        entidadId: prev.sku,
        accion: 'DELETE_PRODUCT_IMAGE',
        datosAnteriores: { imagen_url: prev.imagen_url },
        datosNuevos: { imagen_url: null },
      },
      client
    );

    return { updatedSku: updated.sku, oldUrl: prev.imagen_url };
  });

  deleteStoredImageFile(oldUrl);
  return getProductBySku(updatedSku, actor.rol);
}

module.exports = {
  listProducts,
  getProductBySku,
  createProduct,
  updateProduct,
  updateProductPrice,
  setProductImage,
  removeProductImage,
};
