const {
  getPolicies,
  updatePolicy,
  getDiscounts,
  upsertDiscount,
} = require('../services/policyService');
const { listAuditLogs } = require('../services/auditService');

async function list(req, res, next) {
  try {
    const [policies, discounts] = await Promise.all([getPolicies(), getDiscounts()]);
    res.json({
      politicas: policies.items,
      valores: policies.values,
      descuentos_tipo_cliente: discounts,
    });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const updated = await updatePolicy(req.params.clave, req.body?.valor, req.user);
    res.json({ politica: updated });
  } catch (err) {
    next(err);
  }
}

async function listDiscounts(req, res, next) {
  try {
    const discounts = await getDiscounts();
    res.json({ descuentos: discounts });
  } catch (err) {
    next(err);
  }
}

async function saveDiscount(req, res, next) {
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
}

async function auditLogs(req, res, next) {
  try {
    const logs = await listAuditLogs({
      entidad: req.query.entidad,
      limit: req.query.limit,
    });
    res.json({ auditoria: logs });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, update, listDiscounts, saveDiscount, auditLogs };
