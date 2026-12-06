const {
  listProducts,
  getProductBySku,
  updateProductPrice,
} = require('../services/productoService');

async function list(req, res, next) {
  try {
    const productos = await listProducts(
      {
        marca: req.query.marca,
        categoria: req.query.categoria,
        compatibilidad: req.query.compatibilidad,
        q: req.query.q,
      },
      req.user.rol
    );
    res.json({ productos });
  } catch (err) {
    next(err);
  }
}

async function getBySku(req, res, next) {
  try {
    const producto = await getProductBySku(req.params.sku, req.user.rol);
    res.json({ producto });
  } catch (err) {
    next(err);
  }
}

async function patchPrice(req, res, next) {
  try {
    const producto = await updateProductPrice(
      req.params.sku,
      req.body?.precio_cop,
      { allowMarginOverride: req.body?.allow_margin_override === true },
      req.user
    );
    res.json({ producto });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getBySku, patchPrice };
