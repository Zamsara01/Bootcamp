const express = require('express');
const { getPool } = require('../db/pool');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const { AppError } = require('../utils/errors');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

router.use(authenticate);

router.get('/', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const { rows } = await pool.query('SELECT * FROM clientes ORDER BY cliente_id ASC');
    res.json({ clientes: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const cRes = await pool.query('SELECT * FROM clientes WHERE cliente_id = $1', [req.params.id]);
    if (cRes.rows.length === 0) {
      throw new AppError(404, 'Cliente no encontrado', 'CLIENT_NOT_FOUND');
    }
    const [interacciones, cotizaciones, ventas, pqr] = await Promise.all([
      pool.query('SELECT * FROM interacciones WHERE cliente_id = $1 ORDER BY fecha DESC', [req.params.id]),
      pool.query('SELECT * FROM cotizaciones WHERE cliente_id = $1 ORDER BY fecha_solicitud DESC', [req.params.id]),
      pool.query('SELECT * FROM ventas WHERE cliente_id = $1 ORDER BY fecha DESC', [req.params.id]),
      pool.query('SELECT * FROM pqr WHERE cliente_id = $1 ORDER BY fecha DESC', [req.params.id]),
    ]);
    res.json({
      cliente: cRes.rows[0],
      interacciones: interacciones.rows,
      cotizaciones: cotizaciones.rows,
      ventas: ventas.rows,
      pqr: pqr.rows,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.nombre || !b.segmento || b.autoriza_tratamiento_datos !== true) {
      throw new AppError(
        400,
        'nombre, segmento y autoriza_tratamiento_datos=true son obligatorios',
        'INVALID_CLIENT'
      );
    }

    const pool = getPool();
    const idRes = await pool.query(
      `SELECT COALESCE(MAX(SUBSTRING(cliente_id FROM '[0-9]+')::int), 0) + 1 AS next_num FROM clientes`
    );
    const clienteId = b.cliente_id || `C${String(idRes.rows[0].next_num).padStart(3, '0')}`;

    const { rows } = await pool.query(
      `INSERT INTO clientes (
        cliente_id, nombre, segmento, canal_preferido, ciudad, zona,
        fecha_registro, contacto, telefono, vehiculo_o_especialidad,
        condicion_pago, autoriza_tratamiento_datos, correo
      ) VALUES ($1,$2,$3,$4,$5,$6,CURRENT_DATE,$7,$8,$9,$10,$11,$12)
      RETURNING *`,
      [
        clienteId,
        String(b.nombre).trim(),
        String(b.segmento).trim(),
        b.canal_preferido || 'WhatsApp',
        b.ciudad || null,
        b.zona || null,
        b.contacto || null,
        b.telefono || null,
        b.vehiculo_o_especialidad || null,
        b.condicion_pago || 'Contado',
        true,
        b.correo || null,
      ]
    );

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'clientes',
      entidadId: clienteId,
      accion: 'CREATE_CLIENT',
      datosNuevos: rows[0],
    });

    res.status(201).json({ cliente: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const prev = await pool.query('SELECT * FROM clientes WHERE cliente_id = $1', [req.params.id]);
    if (prev.rows.length === 0) {
      throw new AppError(404, 'Cliente no encontrado', 'CLIENT_NOT_FOUND');
    }

    const b = req.body || {};
    const { rows } = await pool.query(
      `UPDATE clientes
       SET nombre = COALESCE($1, nombre),
           segmento = COALESCE($2, segmento),
           canal_preferido = COALESCE($3, canal_preferido),
           ciudad = COALESCE($4, ciudad),
           telefono = COALESCE($5, telefono),
           condicion_pago = COALESCE($6, condicion_pago),
           correo = COALESCE($7, correo)
       WHERE cliente_id = $8
       RETURNING *`,
      [
        b.nombre || null,
        b.segmento || null,
        b.canal_preferido || null,
        b.ciudad || null,
        b.telefono || null,
        b.condicion_pago || null,
        b.correo || null,
        req.params.id,
      ]
    );

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'clientes',
      entidadId: req.params.id,
      accion: 'UPDATE_CLIENT',
      datosAnteriores: prev.rows[0],
      datosNuevos: rows[0],
    });

    res.json({ cliente: rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
