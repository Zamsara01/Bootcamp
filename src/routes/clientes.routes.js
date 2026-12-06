const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const clientesController = require('../controllers/clientes.controller');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('asesor', 'gerencia'));

router.get('/', clientesController.list);
router.get('/:id', clientesController.getProfile);
router.post('/', clientesController.create);
router.patch('/:id', clientesController.update);

module.exports = router;
