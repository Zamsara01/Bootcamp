const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const cotizacionesController = require('../controllers/cotizaciones.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', cotizacionesController.list);
router.post('/', cotizacionesController.create);
router.post('/:id/contrarespuesta', cotizacionesController.counterRespond);
router.patch('/:id/responder', requireRole('asesor', 'gerencia'), cotizacionesController.respond);
router.post('/:id/cerrar', requireRole('asesor', 'gerencia'), cotizacionesController.close);

module.exports = router;
