const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const ventasController = require('../controllers/ventas.controller');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('asesor', 'gerencia'));
router.get('/', ventasController.list);

module.exports = router;
