const express = require('express');
const { requireWebhookToken } = require('../middlewares/webhookAuth');
const integracionesController = require('../controllers/integraciones.controller');

const router = express.Router();

router.post('/webhooks/appsheet/cotizaciones', requireWebhookToken, integracionesController.appsheetCotizacion);
router.post('/webhooks/make/gemini-borrador', requireWebhookToken, integracionesController.makeGeminiBorrador);
router.post('/webhooks/make/seguimiento-resultado', requireWebhookToken, integracionesController.makeSeguimientoResultado);
router.get('/integraciones/seguimiento/pendientes', requireWebhookToken, integracionesController.seguimientoPendientes);
router.post('/integraciones/seguimiento/baja', requireWebhookToken, integracionesController.seguimientoBaja);
router.get('/integraciones/base-conocimiento', requireWebhookToken, integracionesController.baseConocimiento);

module.exports = router;
