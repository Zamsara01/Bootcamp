const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const productosController = require('../controllers/productos.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', productosController.list);
router.get('/:sku', productosController.getBySku);
router.patch('/:sku/precio', requireRole('gerencia'), productosController.patchPrice);

module.exports = router;
