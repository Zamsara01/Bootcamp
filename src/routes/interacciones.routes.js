const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const interaccionesController = require('../controllers/interacciones.controller');

const router = express.Router();

router.use(authenticate);
router.get('/asesores', interaccionesController.listAdvisors);
router.post('/correo-asesor', interaccionesController.emailAdvisor);
router.get('/', requireRole('asesor', 'gerencia'), interaccionesController.list);
router.post('/', requireRole('asesor', 'gerencia'), interaccionesController.create);

module.exports = router;
