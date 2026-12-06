const { getPool } = require('../config/database');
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

async function listAdvisors(req, res, next) {
  try {
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT nombre, correo, rol
       FROM usuarios
       WHERE activo = TRUE AND rol IN ('asesor', 'gerencia')
       ORDER BY CASE WHEN rol = 'asesor' THEN 0 ELSE 1 END, nombre ASC`
    );
    res.json({ asesores: rows });
  } catch (err) {
    next(err);
  }
}

async function emailAdvisor(req, res, next) {
  try {
    const b = req.body || {};
    const asunto = String(b.asunto || '').trim();
    const mensaje = String(b.mensaje || '').trim();
    const asesorCorreo = String(b.asesor_correo || 'asesor@carsystem.test').trim();
    if (asunto.length < 3 || mensaje.length < 3) {
      throw new AppError(400, 'asunto y mensaje son obligatorios (mínimo 3 caracteres)', 'INVALID_EMAIL_MESSAGE');
    }

    const interaccionId = await Interaccion.getNextId();
    const hora = new Date().toTimeString().slice(0, 5);
    const interaccion = await Interaccion.create({
      interaccion_id: interaccionId,
      hora_entrada: hora,
      canal: 'Correo',
      cliente_id: b.cliente_id || null,
      origen_contacto: 'Portal Cliente',
      campana_id: null,
      asesor_id: asesorCorreo,
      motivo: `${asunto} (De: ${req.user.correo})`,
      cotizacion_id: b.cotizacion_id || null,
      sku_consultado: b.sku || null,
      minutos_primera_respuesta: null,
      minutos_envio_precio: null,
      resultado: mensaje,
    });

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'interacciones',
      entidadId: interaccionId,
      accion: 'CLIENT_EMAIL_ADVISOR',
      datosNuevos: { asesor_correo: asesorCorreo, asunto, cotizacion_id: b.cotizacion_id || null, sku: b.sku || null },
    });

    const mailto_url = `mailto:${encodeURIComponent(asesorCorreo)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(`${mensaje}\n\n--\n${req.user.nombre} (${req.user.correo})`)}`;
    res.status(201).json({ interaccion, mailto_url });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, listAdvisors, emailAdvisor };
