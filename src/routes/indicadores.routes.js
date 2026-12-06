const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const indicadoresController = require('../controllers/indicadores.controller');

const router = express.Router();

router.use(authenticate);
router.get('/', requireRole('asesor', 'gerencia'), indicadoresController.getIndicators);

module.exports = router;
