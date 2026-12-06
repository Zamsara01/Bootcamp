const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const inventarioController = require('../controllers/inventario.controller');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('asesor', 'gerencia'));
router.get('/', inventarioController.list);

module.exports = router;
