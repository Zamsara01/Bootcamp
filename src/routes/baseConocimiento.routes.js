const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const baseConocimientoController = require('../controllers/baseConocimiento.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', requireRole('asesor', 'gerencia'), baseConocimientoController.list);
router.post('/', requireRole('gerencia'), baseConocimientoController.create);

module.exports = router;
