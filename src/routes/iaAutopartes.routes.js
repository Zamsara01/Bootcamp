const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { parseMemoryImage } = require('../middlewares/uploadImage');
const iaAutopartesController = require('../controllers/iaAutopartes.controller');

const router = express.Router();

router.use(authenticate);

router.post('/analizar', parseMemoryImage, iaAutopartesController.analyze);
router.post('/:id/confirmar', iaAutopartesController.confirm);
router.get('/historial', iaAutopartesController.history);

module.exports = router;
