const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const {
  listProducts,
  getProductBySku,
  updateProductPrice,
} = require('../services/productoService');

const router = express.Router();

router.use(authenticate);

router.get('/', async (req, res, next) => {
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
});

router.get('/:sku', async (req, res, next) => {
  try {
    const producto = await getProductBySku(req.params.sku, req.user.rol);
    res.json({ producto });
  } catch (err) {
    next(err);
  }
});

router.patch('/:sku/precio', requireRole('gerencia'), async (req, res, next) => {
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
});

module.exports = router;
