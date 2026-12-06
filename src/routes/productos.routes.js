const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const { uploadProductImage } = require('../middlewares/uploadImage');
const productosController = require('../controllers/productos.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', productosController.list);
router.get('/:sku', productosController.getBySku);
router.post('/', requireRole('asesor', 'gerencia'), productosController.create);
router.put('/:sku', requireRole('gerencia'), productosController.update);
router.patch('/:sku/precio', requireRole('gerencia'), productosController.patchPrice);
router.post('/:sku/imagen', requireRole('gerencia'), uploadProductImage, productosController.uploadImage);
router.delete('/:sku/imagen', requireRole('gerencia'), productosController.deleteImage);

module.exports = router;
