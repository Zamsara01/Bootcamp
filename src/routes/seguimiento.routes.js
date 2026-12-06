const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const seguimientoController = require('../controllers/seguimiento.controller');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('asesor', 'gerencia'));
router.get('/', seguimientoController.list);
router.post('/:id/baja', seguimientoController.optOut);

module.exports = router;
