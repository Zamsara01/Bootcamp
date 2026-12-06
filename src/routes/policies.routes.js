const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const {
  getPolicies,
  updatePolicy,
  getDiscounts,
  upsertDiscount,
} = require('../services/policyService');
const { listAuditLogs } = require('../services/auditService');

const router = express.Router();

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const policies = await getPolicies();
    const discounts = await getDiscounts();
    res.json({
      politicas: policies.items,
      valores: policies.values,
      descuentos_tipo_cliente: discounts,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:clave', requireRole('gerencia'), async (req, res, next) => {
  try {
    const updated = await updatePolicy(req.params.clave, req.body?.valor, req.user);
    res.json({ politica: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/descuentos/list', async (req, res, next) => {
  try {
    const discounts = await getDiscounts();
    res.json({ descuentos: discounts });
  } catch (err) {
    next(err);
  }
});

router.put('/descuentos/:tipoCliente', requireRole('gerencia'), async (req, res, next) => {
  try {
    const updated = await upsertDiscount(
      req.params.tipoCliente,
      req.body?.porcentaje_descuento,
      req.body?.activo,
      req.user
    );
    res.json({ descuento: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/auditoria/logs', requireRole('gerencia'), async (req, res, next) => {
  try {
    const logs = await listAuditLogs({
      entidad: req.query.entidad,
      limit: req.query.limit,
    });
    res.json({ auditoria: logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
