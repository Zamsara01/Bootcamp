const {
  identifyAutopart,
  confirmIdentification,
  listIdentificationHistory,
} = require('../services/autopartBenchmarkService');

async function analyze(req, res, next) {
  try {
    const result = await identifyAutopart(req.memoryImage, req.user);
    res.status(201).json({ identificacion: result });
  } catch (err) {
    next(err);
  }
}

async function confirm(req, res, next) {
  try {
    const updated = await confirmIdentification(req.params.id, req.body || {}, req.user);
    res.json({ identificacion: updated });
  } catch (err) {
    next(err);
  }
}

async function history(req, res, next) {
  try {
    const historial = await listIdentificationHistory(req.user);
    res.json({ historial });
  } catch (err) {
    next(err);
  }
}

module.exports = { analyze, confirm, history };
