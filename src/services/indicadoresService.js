const Cotizacion = require('../models/Cotizacion');
const Inventario = require('../models/Inventario');
const Campana = require('../models/Campana');
const Cliente = require('../models/Cliente');
const Auditoria = require('../models/Auditoria');
const { getPool } = require('../config/database');

function resolvePeriod({ periodo = '30d', desde, hasta } = {}) {
  const today = new Date();
  const end = hasta ? new Date(`${hasta}T00:00:00Z`) : today;
  let start = new Date(end);
  if (periodo === 'hoy') start = new Date(end);
  else if (periodo === '7d') start.setUTCDate(start.getUTCDate() - 6);
  else if (periodo === '30d') start.setUTCDate(start.getUTCDate() - 29);
  else if (periodo === 'mes') start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
  else if (periodo === 'anio') start = new Date(Date.UTC(end.getUTCFullYear(), 0, 1));
  else if (periodo === 'personalizado' && desde && hasta) start = new Date(`${desde}T00:00:00Z`);
  else throw new Error('Período de dashboard inválido');
  if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf()) || start > end) throw new Error('Rango de fechas inválido');
  return { periodo, desde: start.toISOString().slice(0, 10), hasta: end.toISOString().slice(0, 10) };
}

async function getExecutiveMetrics(filters) {
  const period = resolvePeriod(filters);
  const { rows } = await getPool().query(`
    WITH p AS (SELECT $1::date AS desde, $2::date AS hasta),
    ventas_periodo AS (SELECT * FROM ventas, p WHERE fecha BETWEEN p.desde AND p.hasta),
    cotizaciones_periodo AS (SELECT * FROM cotizaciones, p WHERE fecha_solicitud::date BETWEEN p.desde AND p.hasta)
    SELECT json_build_object(
      'periodo', $3::text,
      'desde', $1,
      'hasta', $2,
      'kpis', json_build_object(
        'ventas_totales_cop', COALESCE((SELECT SUM(valor_cop) FROM ventas_periodo), 0),
        'numero_ventas', (SELECT COUNT(*) FROM ventas_periodo),
        'cotizaciones_pendientes', (SELECT COUNT(*) FROM cotizaciones_periodo WHERE estado IN ('Nueva','En bandeja','Respondida')),
        'valor_cotizaciones_pendientes_cop', COALESCE((SELECT SUM(precio_cotizado * cantidad) FROM cotizaciones_periodo WHERE estado IN ('Nueva','En bandeja','Respondida')), 0),
        'clientes_registrados', (SELECT COUNT(*) FROM clientes)
      ),
      'ventas_por_fecha', COALESCE((SELECT json_agg(x ORDER BY x.fecha) FROM (SELECT fecha, SUM(valor_cop)::numeric AS valor_cop, SUM(cantidad)::int AS cantidad FROM ventas_periodo GROUP BY fecha) x), '[]'::json),
      'ventas_por_producto', COALESCE((SELECT json_agg(x ORDER BY x.valor_cop DESC) FROM (SELECT v.sku, p.producto, SUM(v.cantidad)::int AS cantidad, SUM(v.valor_cop)::numeric AS valor_cop FROM ventas_periodo v JOIN productos p ON p.sku=v.sku GROUP BY v.sku,p.producto LIMIT 8) x), '[]'::json),
      'cotizaciones_por_estado', COALESCE((SELECT json_agg(x) FROM (SELECT estado, COUNT(*)::int AS total FROM cotizaciones_periodo GROUP BY estado) x), '[]'::json)
    ) AS dashboard`, [period.desde, period.hasta, period.periodo]);
  return rows[0].dashboard;
}

async function getDashboardIndicators(rol, filters = {}) {
  const [
    linea_base_historico,
    operacion_actual,
    campanas_roas,
    inventario_resumen,
    conteos_generales,
    alertas_inventario,
    actividad_reciente,
    conversion_por_segmento,
    recuperacion_y_embudo,
  ] = await Promise.all([
    Cotizacion.getHistoricalMetrics(),
    Cotizacion.getLiveMetrics(),
    Campana.findAllWithRoas(),
    Inventario.getSummary(),
    Cliente.getGeneralCounts(),
    Inventario.getLowStockAlerts(),
    Auditoria.listRecentSummary(8),
    Cotizacion.getConversionBySegment(),
    Cotizacion.getRecoveryAndFunnelMetrics(),
  ]);

  const response = {
    linea_base_historico,
    operacion_actual,
    inventario_resumen,
    conteos_generales,
    alertas_inventario,
    actividad_reciente,
    campanas_roas,
    conversion_por_segmento,
    recuperacion_y_embudo,
  };
  response.ejecutivo = await getExecutiveMetrics(filters);

  if (rol === 'gerencia') {
    response.cartera_por_segmento = await Cliente.getPortfolioBySegment();
  }

  return response;
}

module.exports = { getDashboardIndicators, resolvePeriod };
