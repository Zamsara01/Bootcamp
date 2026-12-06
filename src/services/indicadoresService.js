const Cotizacion = require('../models/Cotizacion');
const Inventario = require('../models/Inventario');
const Campana = require('../models/Campana');
const Cliente = require('../models/Cliente');
const Auditoria = require('../models/Auditoria');

async function getDashboardIndicators(rol) {
  const [
    linea_base_historico,
    operacion_actual,
    campanas_roas,
    inventario_resumen,
    conteos_generales,
    alertas_inventario,
    actividad_reciente,
  ] = await Promise.all([
    Cotizacion.getHistoricalMetrics(),
    Cotizacion.getLiveMetrics(),
    Campana.findAllWithRoas(),
    Inventario.getSummary(),
    Cliente.getGeneralCounts(),
    Inventario.getLowStockAlerts(),
    Auditoria.listRecentSummary(8),
  ]);

  const response = {
    linea_base_historico,
    operacion_actual,
    inventario_resumen,
    conteos_generales,
    alertas_inventario,
    actividad_reciente,
    campanas_roas,
  };

  if (rol === 'gerencia') {
    response.cartera_por_segmento = await Cliente.getPortfolioBySegment();
  }

  return response;
}

module.exports = { getDashboardIndicators };
