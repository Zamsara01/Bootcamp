const Auditoria = require('../models/Auditoria');

async function recordAudit(payload, dbClient = null) {
  return Auditoria.insert(payload, dbClient);
}

async function listAuditLogs(filters = {}) {
  return Auditoria.list(filters);
}

module.exports = { recordAudit, listAuditLogs };
