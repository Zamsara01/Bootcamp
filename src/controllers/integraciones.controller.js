const {
  processAppSheetQuote,
  processGeminiDraft,
  listPendingFollowups,
  recordFollowupResult,
  optOutFollowup,
  getKnowledgeBase,
} = require('../services/webhookService');

async function appsheetCotizacion(req, res, next) {
  try {
    const key = req.headers['x-idempotency-key'] || req.body?.event_id;
    const result = await processAppSheetQuote(req.body || {}, key);
    res.status(result.idempotent_replay ? 200 : 201).json(result);
  } catch (err) {
    next(err);
  }
}

async function makeGeminiBorrador(req, res, next) {
  try {
    const key = req.headers['x-idempotency-key'] || req.body?.event_id;
    const result = await processGeminiDraft(req.body || {}, key);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function makeSeguimientoResultado(req, res, next) {
  try {
    const key = req.headers['x-idempotency-key'] || req.body?.event_id;
    const result = await recordFollowupResult(req.body || {}, key);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function seguimientoPendientes(req, res, next) {
  try {
    const pendientes = await listPendingFollowups();
    res.json({ pendientes });
  } catch (err) {
    next(err);
  }
}

async function seguimientoBaja(req, res, next) {
  try {
    const seguimiento = await optOutFollowup(req.body?.id_cotizacion);
    res.json({ seguimiento });
  } catch (err) {
    next(err);
  }
}

async function baseConocimiento(req, res, next) {
  try {
    const items = await getKnowledgeBase();
    res.json({ base_conocimiento: items });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  appsheetCotizacion,
  makeGeminiBorrador,
  makeSeguimientoResultado,
  seguimientoPendientes,
  seguimientoBaja,
  baseConocimiento,
};
