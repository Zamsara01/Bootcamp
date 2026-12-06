const {
  listProducts,
  getProductBySku,
  createProduct,
  updateProduct,
  updateProductPrice,
  setProductImage,
  removeProductImage,
} = require('../services/productoService');

async function list(req, res, next) {
  try {
    const productos = await listProducts(
      {
        marca: req.query.marca,
        categoria: req.query.categoria,
        compatibilidad: req.query.compatibilidad,
        q: req.query.q,
        limit: req.query.limit,
        offset: req.query.offset,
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

async function create(req, res, next) {
  try {
    const producto = await createProduct(req.body || {}, req.user);
    res.status(201).json({ producto });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const producto = await updateProduct(req.params.sku, req.body || {}, req.user);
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

async function uploadImage(req, res, next) {
  try {
    const producto = await setProductImage(req.params.sku, req.uploadedImage, req.user);
    res.json({ producto });
  } catch (err) {
    next(err);
  }
}

async function deleteImage(req, res, next) {
  try {
    const producto = await removeProductImage(req.params.sku, req.user);
    res.json({ producto });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  list,
  getBySku,
  create,
  update,
  patchPrice,
  uploadImage,
  deleteImage,
};
