const express = require('express');
const { requireWebhookToken } = require('../middlewares/webhookAuth');
const {
  processAppSheetQuote,
  processGeminiDraft,
  listPendingFollowups,
  recordFollowupResult,
  optOutFollowup,
  getKnowledgeBase,
} = require('../services/webhookService');

const router = express.Router();

router.post('/webhooks/appsheet/cotizaciones', requireWebhookToken, async (req, res, next) => {
  try {
    const key = req.headers['x-idempotency-key'] || req.body?.event_id;
    const result = await processAppSheetQuote(req.body || {}, key);
    res.status(result.idempotent_replay ? 200 : 201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/webhooks/make/gemini-borrador', requireWebhookToken, async (req, res, next) => {
  try {
    const key = req.headers['x-idempotency-key'] || req.body?.event_id;
    const result = await processGeminiDraft(req.body || {}, key);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/webhooks/make/seguimiento-resultado', requireWebhookToken, async (req, res, next) => {
  try {
    const key = req.headers['x-idempotency-key'] || req.body?.event_id;
    const result = await recordFollowupResult(req.body || {}, key);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/integraciones/seguimiento/pendientes', requireWebhookToken, async (req, res, next) => {
  try {
    const pendientes = await listPendingFollowups();
    res.json({ pendientes });
  } catch (err) {
    next(err);
  }
});

router.post('/integraciones/seguimiento/baja', requireWebhookToken, async (req, res, next) => {
  try {
    const seguimiento = await optOutFollowup(req.body?.id_cotizacion);
    res.json({ seguimiento });
  } catch (err) {
    next(err);
  }
});

router.get('/integraciones/base-conocimiento', requireWebhookToken, async (req, res, next) => {
  try {
    const items = await getKnowledgeBase();
    res.json({ base_conocimiento: items });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
