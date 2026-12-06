const express = require('express');
const { getPool } = require('../db/pool');
const { authenticate } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');

const router = express.Router();

router.use(authenticate);

router.get('/', requireRole('asesor', 'gerencia'), async (req, res, next) => {
  try {
    const pool = getPool();

    const [histRes, liveRes, campanasRes, invRes] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY horas_respuesta)::numeric, 2) AS mediana_horas_respuesta,
          COUNT(*) FILTER (WHERE estado = 'Ganada')::int AS ganadas,
          COUNT(*) FILTER (WHERE estado = 'Perdida')::int AS perdidas,
          ROUND(
            (COUNT(*) FILTER (WHERE estado = 'Ganada')::numeric /
             NULLIF(COUNT(*) FILTER (WHERE estado IN ('Ganada', 'Perdida')), 0)) * 100, 1
          ) AS tasa_cierre_pct,
          ROUND(
            (COUNT(*) FILTER (WHERE canal IS NOT NULL AND canal <> '')::numeric / NULLIF(COUNT(*), 0)) * 100, 1
          ) AS pct_con_canal
        FROM cotizaciones_historico
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          ROUND(
            PERCENTILE_CONT(0.5) WITHIN GROUP (
              ORDER BY EXTRACT(EPOCH FROM (hora_respuesta - fecha_solicitud)) / 3600.0
            )::numeric, 4
          ) AS mediana_horas_respuesta,
          COUNT(*) FILTER (WHERE respondida_por = 'automatica')::int AS respuestas_automaticas,
          ROUND(
            (COUNT(*) FILTER (WHERE respondida_por = 'automatica')::numeric / NULLIF(COUNT(*), 0)) * 100, 1
          ) AS pct_respuestas_automaticas,
          COUNT(*) FILTER (WHERE estado = 'Ganada')::int AS ganadas,
          COUNT(*) FILTER (WHERE estado = 'Perdida')::int AS perdidas,
          ROUND(
            (COUNT(*) FILTER (WHERE estado = 'Ganada')::numeric /
             NULLIF(COUNT(*) FILTER (WHERE estado IN ('Ganada', 'Perdida')), 0)) * 100, 1
          ) AS tasa_cierre_pct,
          ROUND(
            (COUNT(*) FILTER (WHERE canal IS NOT NULL AND canal <> '')::numeric / NULLIF(COUNT(*), 0)) * 100, 1
          ) AS pct_con_canal
        FROM cotizaciones
      `),
      pool.query(`
        SELECT campana_id, nombre, inversion_cop, valor_ventas_con_origen_cop,
               CASE WHEN inversion_cop > 0
                 THEN ROUND((valor_ventas_con_origen_cop / inversion_cop)::numeric, 2)
                 ELSE 0
               END AS roas
        FROM campanas
        ORDER BY campana_id
      `),
      pool.query(`
        SELECT
          SUM(stock_registrado)::int AS total_stock_registrado,
          SUM(stock_fisico)::int AS total_stock_fisico
        FROM inventario
      `),
    ]);

    const response = {
      linea_base_historico: histRes.rows[0],
      operacion_actual: liveRes.rows[0],
      inventario_resumen: invRes.rows[0],
      campanas_roas: campanasRes.rows,
    };

    if (req.user.rol === 'gerencia') {
      const carteraRes = await pool.query(`
        SELECT
          c.segmento,
          COUNT(DISTINCT c.cliente_id)::int AS clientes,
          COALESCE(SUM(v.valor_cop), 0)::numeric AS total_ventas_cop,
          MAX(v.fecha) AS ultima_compra
        FROM clientes c
        LEFT JOIN ventas v ON v.cliente_id = c.cliente_id
        GROUP BY c.segmento
        ORDER BY total_ventas_cop DESC
      `);
      response.cartera_por_segmento = carteraRes.rows;
    }

    res.json(response);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
