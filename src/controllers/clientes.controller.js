const Cliente = require('../models/Cliente');
const { AppError } = require('../utils/errors');
const { recordAudit } = require('../services/auditService');

async function list(req, res, next) {
  try {
    const clientes = await Cliente.findAll();
    res.json({ clientes });
  } catch (err) {
    next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const cliente = await Cliente.findById(req.params.id);
    if (!cliente) {
      throw new AppError(404, 'Cliente no encontrado', 'CLIENT_NOT_FOUND');
    }
    const relations = await Cliente.getProfileRelations(req.params.id);
    res.json({ cliente, ...relations });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const b = req.body || {};
    if (!b.nombre || !b.segmento || b.autoriza_tratamiento_datos !== true) {
      throw new AppError(
        400,
        'nombre, segmento y autoriza_tratamiento_datos=true son obligatorios',
        'INVALID_CLIENT'
      );
    }

    const clienteId = b.cliente_id || (await Cliente.getNextId());
    const cliente = await Cliente.create({
      cliente_id: clienteId,
      nombre: String(b.nombre).trim(),
      segmento: String(b.segmento).trim(),
      canal_preferido: b.canal_preferido || 'WhatsApp',
      ciudad: b.ciudad || null,
      zona: b.zona || null,
      contacto: b.contacto || null,
      telefono: b.telefono || null,
      vehiculo_o_especialidad: b.vehiculo_o_especialidad || null,
      condicion_pago: b.condicion_pago || 'Contado',
      autoriza_tratamiento_datos: true,
      correo: b.correo || null,
    });

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'clientes',
      entidadId: clienteId,
      accion: 'CREATE_CLIENT',
      datosNuevos: cliente,
    });

    res.status(201).json({ cliente });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const prev = await Cliente.findById(req.params.id);
    if (!prev) {
      throw new AppError(404, 'Cliente no encontrado', 'CLIENT_NOT_FOUND');
    }

    const cliente = await Cliente.update(req.params.id, req.body || {});

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'clientes',
      entidadId: req.params.id,
      accion: 'UPDATE_CLIENT',
      datosAnteriores: prev,
      datosNuevos: cliente,
    });

    res.json({ cliente });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getProfile, create, update };
