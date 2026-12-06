const PQR = require('../models/PQR');
const { AppError } = require('../utils/errors');
const { recordAudit } = require('../services/auditService');

async function list(req, res, next) {
  try {
    const userEmail = req.user.rol === 'cliente' ? req.user.correo : null;
    const pqr = await PQR.findAllDetailed({ userEmail });
    res.json({ pqr });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const b = req.body || {};
    if (!b.tipo || !b.canal || !b.descripcion) {
      throw new AppError(400, 'tipo, canal y descripcion son obligatorios', 'INVALID_PQR');
    }

    const pqrId = await PQR.getNextId();
    const pqr = await PQR.create({
      pqr_id: pqrId,
      cliente_id: b.cliente_id || null,
      venta_id: b.venta_id || null,
      cotizacion_id: b.cotizacion_id || null,
      sku: b.sku || null,
      tipo: String(b.tipo).trim(),
      canal: String(b.canal).trim(),
      descripcion: String(b.descripcion).trim(),
      responsable: req.user.correo,
    });

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'pqr',
      entidadId: pqrId,
      accion: 'CREATE_PQR',
      datosNuevos: pqr,
    });

    res.status(201).json({ pqr });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const prev = await PQR.findById(req.params.id);
    if (!prev) {
      throw new AppError(404, 'PQR no encontrada', 'PQR_NOT_FOUND');
    }

    const b = req.body || {};
    const pqr = await PQR.update(req.params.id, {
      estado: b.estado || null,
      dias_resolucion: b.dias_resolucion !== undefined && b.dias_resolucion !== '' ? Number(b.dias_resolucion) : null,
      responsable: b.responsable || req.user.correo,
    });

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'pqr',
      entidadId: req.params.id,
      accion: 'UPDATE_PQR',
      datosAnteriores: prev,
      datosNuevos: pqr,
    });

    res.json({ pqr });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, update };
