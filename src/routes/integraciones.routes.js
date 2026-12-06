const express = require('express');
const { requireWebhookToken } = require('../middlewares/webhookAuth');
const integracionesController = require('../controllers/integraciones.controller');

const router = express.Router();

router.use(requireWebhookToken);

router.post('/webhooks/appsheet/cotizaciones', integracionesController.appsheetCotizacion);
router.post('/webhooks/make/gemini-borrador', integracionesController.makeGeminiBorrador);
router.post('/webhooks/make/seguimiento-resultado', integracionesController.makeSeguimientoResultado);
router.get('/integraciones/seguimiento/pendientes', integracionesController.seguimientoPendientes);
router.post('/integraciones/seguimiento/baja', integracionesController.seguimientoBaja);
router.get('/integraciones/base-conocimiento', integracionesController.baseConocimiento);

module.exports = router;
