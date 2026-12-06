const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const campanasController = require('../controllers/campanas.controller');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('asesor', 'gerencia'));
router.get('/', campanasController.list);

module.exports = router;
