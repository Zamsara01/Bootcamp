const express = require('express');
const { getPool } = require('../db/pool');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const { AppError } = require('../utils/errors');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

router.use(authenticate);

// Inventario (Control 2: costo_promedio_cop solo visible para gerencia)
router.get('/inventario', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const { rows } = await pool.query(`
      SELECT i.sku, p.producto, p.categoria, p.marca, i.ubicacion,
             i.stock_registrado, i.stock_fisico,
             (i.stock_fisico - i.stock_registrado) AS diferencia,
             i.stock_minimo, i.tiempo_reposicion_dias,
             i.costo_promedio_cop, i.ultima_actualizacion_hoja,
             i.fecha_conteo_fisico, i.unidades_vendidas_jul_sep,
             (i.stock_fisico <= i.stock_minimo) AS alerta_stock_bajo
      FROM inventario i
      JOIN productos p ON p.sku = i.sku
      ORDER BY (i.stock_fisico <= i.stock_minimo) DESC, i.sku ASC
    `);

    const inventario = rows.map((r) => {
      if (req.user.rol !== 'gerencia') {
        const copy = { ...r };
        delete copy.costo_promedio_cop;
        return copy;
      }
      return r;
    });

    res.json({ inventario });
  } catch (err) {
    next(err);
  }
});

// Ventas
router.get('/ventas', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const { rows } = await pool.query(`
      SELECT v.*, p.producto AS nombre_producto, p.marca, c.nombre AS nombre_cliente, c.segmento
      FROM ventas v
      LEFT JOIN productos p ON p.sku = v.sku
      LEFT JOIN clientes c ON c.cliente_id = v.cliente_id
      ORDER BY v.fecha DESC, v.venta_id DESC
    `);
    res.json({ ventas: rows });
  } catch (err) {
    next(err);
  }
});

// Campañas con ROAS calculado
router.get('/campanas', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const { rows } = await pool.query(`
      SELECT *,
             CASE WHEN inversion_cop > 0
               THEN ROUND((valor_ventas_con_origen_cop / inversion_cop)::numeric, 2)
               ELSE 0
             END AS roas
      FROM campanas
      ORDER BY campana_id ASC
    `);
    res.json({ campanas: rows });
  } catch (err) {
    next(err);
  }
});

// Interacciones
router.get('/interacciones', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const { rows } = await pool.query(`
      SELECT i.*, c.nombre AS nombre_cliente
      FROM interacciones i
      LEFT JOIN clientes c ON c.cliente_id = i.cliente_id
      ORDER BY i.fecha DESC NULLS LAST, i.interaccion_id DESC
    `);
    res.json({ interacciones: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/interacciones', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.canal || !b.motivo || !b.resultado) {
      throw new AppError(400, 'canal, motivo y resultado son obligatorios', 'INVALID_INTERACTION');
    }
    const pool = getPool();
    const idRes = await pool.query(
      `SELECT COALESCE(MAX(SUBSTRING(interaccion_id FROM '[0-9]+')::int), 0) + 1 AS next_num FROM interacciones`
    );
    const interaccionId = `I${String(idRes.rows[0].next_num).padStart(4, '0')}`;
    const hora = new Date().toTimeString().slice(0, 5);

    const { rows } = await pool.query(
      `INSERT INTO interacciones (
        interaccion_id, fecha, hora_entrada, canal, cliente_id, origen_contacto,
        campana_id, asesor_id, motivo, cotizacion_id, sku_consultado,
        minutos_primera_respuesta, minutos_envio_precio, resultado
      ) VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        interaccionId,
        hora,
        String(b.canal).trim(),
        b.cliente_id || null,
        b.origen_contacto || 'Directo',
        b.campana_id || null,
        req.user.correo,
        String(b.motivo).trim(),
        b.cotizacion_id || null,
        b.sku_consultado || null,
        b.minutos_primera_respuesta ? Number(b.minutos_primera_respuesta) : null,
        b.minutos_envio_precio ? Number(b.minutos_envio_precio) : null,
        String(b.resultado).trim(),
      ]
    );

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'interacciones',
      entidadId: interaccionId,
      accion: 'CREATE_INTERACTION',
      datosNuevos: rows[0],
    });

    res.status(201).json({ interaccion: rows[0] });
  } catch (err) {
    next(err);
  }
});

// PQR
router.get('/pqr', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const { rows } = await pool.query(`
      SELECT p.*, c.nombre AS nombre_cliente
      FROM pqr p
      LEFT JOIN clientes c ON c.cliente_id = p.cliente_id
      ORDER BY p.fecha DESC NULLS LAST, p.pqr_id DESC
    `);
    res.json({ pqr: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/pqr', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.tipo || !b.canal || !b.descripcion) {
      throw new AppError(400, 'tipo, canal y descripcion son obligatorios', 'INVALID_PQR');
    }
    const pool = getPool();
    const idRes = await pool.query(
      `SELECT COALESCE(MAX(SUBSTRING(pqr_id FROM '[0-9]+')::int), 0) + 1 AS next_num FROM pqr`
    );
    const pqrId = `PQR-${String(idRes.rows[0].next_num).padStart(2, '0')}`;

    const { rows } = await pool.query(
      `INSERT INTO pqr (
        pqr_id, fecha, cliente_id, venta_id, cotizacion_id, sku,
        tipo, canal, descripcion, estado, dias_resolucion, responsable
      ) VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6, $7, $8, 'Abierta', NULL, $9)
      RETURNING *`,
      [
        pqrId,
        b.cliente_id || null,
        b.venta_id || null,
        b.cotizacion_id || null,
        b.sku || null,
        String(b.tipo).trim(),
        String(b.canal).trim(),
        String(b.descripcion).trim(),
        req.user.correo,
      ]
    );

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'pqr',
      entidadId: pqrId,
      accion: 'CREATE_PQR',
      datosNuevos: rows[0],
    });

    res.status(201).json({ pqr: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/pqr/:id', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const b = req.body || {};
    const pool = getPool();
    const prev = await pool.query('SELECT * FROM pqr WHERE pqr_id = $1', [req.params.id]);
    if (prev.rows.length === 0) {
      throw new AppError(404, 'PQR no encontrada', 'PQR_NOT_FOUND');
    }

    const { rows } = await pool.query(
      `UPDATE pqr
       SET estado = COALESCE($1, estado),
           dias_resolucion = COALESCE($2, dias_resolucion),
           responsable = COALESCE($3, responsable)
       WHERE pqr_id = $4
       RETURNING *`,
      [
        b.estado || null,
        b.dias_resolucion !== undefined && b.dias_resolucion !== '' ? Number(b.dias_resolucion) : null,
        b.responsable || req.user.correo,
        req.params.id,
      ]
    );

    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'pqr',
      entidadId: req.params.id,
      accion: 'UPDATE_PQR',
      datosAnteriores: prev.rows[0],
      datosNuevos: rows[0],
    });

    res.json({ pqr: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Publicaciones comerciales
router.get('/publicaciones', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const { rows } = await pool.query(`
      SELECT pub.*, cmp.nombre AS nombre_campana
      FROM publicaciones pub
      LEFT JOIN campanas cmp ON cmp.campana_id = pub.campana_id
      ORDER BY pub.fecha DESC NULLS LAST, pub.post_id ASC
    `);
    res.json({ publicaciones: rows });
  } catch (err) {
    next(err);
  }
});

// Seguimiento comercial (consulta administrativa para asesor/gerencia)
router.get('/seguimiento', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const { rows } = await pool.query(`
      SELECT s.*, c.cliente_nombre, c.cliente_correo, c.sku, c.estado AS estado_cotizacion,
             c.fecha_solicitud, c.hora_respuesta, c.motivo_cierre
      FROM seguimiento s
      JOIN cotizaciones c ON c.id_cotizacion = s.id_cotizacion
      ORDER BY s.actualizado_en DESC
    `);
    res.json({ seguimiento: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/seguimiento/:id/baja', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();
    const { rows } = await pool.query(
      `UPDATE seguimiento SET baja = TRUE, actualizado_en = NOW() WHERE id_cotizacion = $1 RETURNING *`,
      [req.params.id]
    );
    if (rows.length === 0) {
      throw new AppError(404, 'Registro de seguimiento no encontrado', 'FOLLOWUP_NOT_FOUND');
    }
    await recordAudit({
      usuarioCorreo: req.user.correo,
      rol: req.user.rol,
      entidad: 'seguimiento',
      entidadId: req.params.id,
      accion: 'OPT_OUT_FOLLOWUP',
      datosNuevos: rows[0],
    });
    res.json({ seguimiento: rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
