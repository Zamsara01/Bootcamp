const { withTransaction } = require('../config/database');
const Producto = require('../models/Producto');
const { AppError } = require('../utils/errors');
const { sanitizeProductByRole } = require('../middlewares/rbac');
const {
  getPolicies,
  calculateGrossMargin,
  calculateMinimumAllowedPrice,
} = require('./policyService');
const { recordAudit } = require('./auditService');

async function listProducts(filters = {}, rol) {
  const rows = await Producto.findAllFiltered(filters);
  return rows.map((r) => sanitizeProductByRole(r, rol));
}

async function getProductBySku(sku, rol) {
  const row = await Producto.findBySku(sku);
  if (!row) {
    throw new AppError(404, `Producto '${sku}' no encontrado`, 'PRODUCT_NOT_FOUND');
  }
  return sanitizeProductByRole(row, rol);
}

async function updateProductPrice(sku, nuevoPrecio, { allowMarginOverride = false } = {}, actor) {
  const updatedSku = await withTransaction(async (client) => {
    const prod = await Producto.findForPriceUpdate(sku, client);
    if (!prod) {
      throw new AppError(404, `Producto '${sku}' no encontrado`, 'PRODUCT_NOT_FOUND');
    }

    const precioNum = Number(nuevoPrecio);
    if (!Number.isFinite(precioNum) || precioNum <= 0) {
      throw new AppError(400, 'El precio debe ser mayor que 0', 'INVALID_PRICE');
    }

    const costo = Number(prod.costo_promedio_cop);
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

    const precioAnterior = Number(prod.precio_cop);
    await Producto.updatePrice(prod.sku, precioNum, actor.correo, client);

    await recordAudit(
      {
        usuarioCorreo: actor.correo,
        rol: actor.rol,
        entidad: 'productos',
        entidadId: prod.sku,
        accion: allowMarginOverride ? 'UPDATE_PRICE_OVERRIDE' : 'UPDATE_PRICE',
        datosAnteriores: { precio_cop: precioAnterior },
        datosNuevos: { precio_cop: precioNum, margen_bruto: margen },
      },
      client
    );

    return prod.sku;
  });

  return getProductBySku(updatedSku, actor.rol);
}

module.exports = { listProducts, getProductBySku, updateProductPrice };
