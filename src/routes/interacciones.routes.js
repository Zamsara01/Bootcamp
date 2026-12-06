const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const interaccionesController = require('../controllers/interacciones.controller');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('asesor', 'gerencia'));
router.get('/', interaccionesController.list);
router.post('/', interaccionesController.create);

module.exports = router;
