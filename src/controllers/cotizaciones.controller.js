const {
  createQuote,
  listQuotes,
  respondQuote,
  closeQuote,
  counterRespondQuote,
} = require('../services/cotizacionService');

async function list(req, res, next) {
  try {
    const cotizaciones = await listQuotes({ estado: req.query.estado }, req.user);
    res.json({ cotizaciones });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const cotizacion = await createQuote(req.body || {}, req.user);
    res.status(201).json({ cotizacion });
  } catch (err) {
    next(err);
  }
}

async function respond(req, res, next) {
  try {
    const cotizacion = await respondQuote(req.params.id, req.body || {}, req.user);
    res.json({ cotizacion });
  } catch (err) {
    next(err);
  }
}

async function close(req, res, next) {
  try {
    const cotizacion = await closeQuote(req.params.id, req.body || {}, req.user);
    res.json({ cotizacion });
  } catch (err) {
    next(err);
  }
}

async function counterRespond(req, res, next) {
  try {
    const cotizacion = await counterRespondQuote(req.params.id, req.body || {}, req.user);
    res.json({ cotizacion });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, respond, close, counterRespond };
