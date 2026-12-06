const Seguimiento = require('../models/Seguimiento');
const { AppError } = require('../utils/errors');
const { recordAudit } = require('../services/auditService');

async function list(req, res, next) {
  try {
    const seguimiento = await Seguimiento.findAllDetailed();
    res.json({ seguimiento });
  } catch (err) {
    next(err);
  }
}

async function optOut(req, res, next) {
  try {
    const seguimiento = await Seguimiento.setOptOut(req.params.id);
    if (!seguimiento) {
      throw new AppError(404, 'Registro de seguimiento no encontrado', 'FOLLOWUP_NOT_FOUND');
    }
    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'seguimiento',
      entidadId: req.params.id,
      accion: 'OPT_OUT_FOLLOWUP',
      datosNuevos: seguimiento,
    });
    res.json({ seguimiento });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, optOut };
