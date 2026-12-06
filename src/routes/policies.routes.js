const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const policiesController = require('../controllers/policies.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', policiesController.list);
router.put('/:clave', requireRole('gerencia'), policiesController.update);
router.get('/descuentos/list', policiesController.listDiscounts);
router.put('/descuentos/:tipoCliente', requireRole('gerencia'), policiesController.saveDiscount);
router.get('/auditoria/logs', requireRole('gerencia'), policiesController.auditLogs);

module.exports = router;
