const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const {
  createQuote,
  listQuotes,
  respondQuote,
  closeQuote,
} = require('../services/cotizacionService');

const router = express.Router();

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const cotizaciones = await listQuotes({ estado: req.query.estado }, req.user);
    res.json({ cotizaciones });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const cotizacion = await createQuote(req.body || {}, req.user);
    res.status(201).json({ cotizacion });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/responder', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const cotizacion = await respondQuote(req.params.id, req.body || {}, req.user);
    res.json({ cotizacion });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cerrar', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const cotizacion = await closeQuote(req.params.id, req.body || {}, req.user);
    res.json({ cotizacion });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
