const Interaccion = require('../models/Interaccion');
const { AppError } = require('../utils/errors');
const { recordAudit } = require('../services/auditService');

async function list(req, res, next) {
  try {
    const interacciones = await Interaccion.findAllDetailed();
    res.json({ interacciones });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const b = req.body || {};
    if (!b.canal || !b.motivo || !b.resultado) {
      throw new AppError(400, 'canal, motivo y resultado son obligatorios', 'INVALID_INTERACTION');
    }

    const interaccionId = await Interaccion.getNextId();
    const hora = new Date().toTimeString().slice(0, 5);
    const interaccion = await Interaccion.create({
      interaccion_id: interaccionId,
      hora_entrada: hora,
      canal: String(b.canal).trim(),
      cliente_id: b.cliente_id || null,
      origen_contacto: b.origen_contacto || 'Directo',
      campana_id: b.campana_id || null,
      asesor_id: req.user.correo,
      motivo: String(b.motivo).trim(),
      cotizacion_id: b.cotizacion_id || null,
      sku_consultado: b.sku_consultado || null,
      minutos_primera_respuesta: b.minutos_primera_respuesta ? Number(b.minutos_primera_respuesta) : null,
      minutos_envio_precio: b.minutos_envio_precio ? Number(b.minutos_envio_precio) : null,
      resultado: String(b.resultado).trim(),
    });

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'interacciones',
      entidadId: interaccionId,
      accion: 'CREATE_INTERACTION',
      datosNuevos: interaccion,
    });

    res.status(201).json({ interaccion });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create };
