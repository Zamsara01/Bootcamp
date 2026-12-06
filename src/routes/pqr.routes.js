const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const pqrController = require('../controllers/pqr.controller');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('asesor', 'gerencia'));
router.get('/', pqrController.list);
router.post('/', pqrController.create);
router.patch('/:id', pqrController.update);

module.exports = router;
