const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { parseCsvFile } = require('../../src/utils/csvParser');
const { matchAgainstBenchmark } = require('../../src/services/autopartBenchmarkService');
const { evaluateBenchmark } = require('../../src/services/benchmarkEvaluator');
const { analyzeAutopartImage, setVisionProvider } = require('../../src/services/ai/visionProvider');
const { env } = require('../../src/config/env');

const productos = parseCsvFile(path.resolve(__dirname, '../../data/raw/productos.csv'));
const inventario = parseCsvFile(path.resolve(__dirname, '../../data/raw/inventario.csv'));
const catalog = productos.map((p) => {
  const inv = inventario.find((i) => i.sku === p.sku) || {};
  return { ...p, stock_fisico: Number(inv.stock_fisico || 0), imagen_url: null };
});

test('matchAgainstBenchmark identifica pieza conocida por referencia y marca', () => {
  const aiResult = {
    nombre_pieza: 'Pastillas de freno delanteras',
    categoria_automotriz: 'Frenos',
    fabricante_visible: 'Frenotec',
    referencia_visible: 'FT-D1729',
    caracteristicas_fisicas: ['juego semimetálico', 'sensor acústico'],
    vehiculos_compatibles: ['Mazda 3'],
    estado_identificacion: 'confirmada',
  };

  const matches = matchAgainstBenchmark(aiResult, catalog);
  assert.ok(matches.length >= 1);
  assert.equal(matches[0].sku, 'FR-101');
  assert.equal(matches[0].nivel_confianza, 'confirmada');
  assert.equal('precio_cop' in matches[0], false); // IA no expone ni fija precios
});

test('matchAgainstBenchmark retorna [] ante pieza no reconocida y baja confianza si es incierta', () => {
  const unknown = matchAgainstBenchmark({ estado_identificacion: 'no_reconocida' }, catalog);
  assert.deepEqual(unknown, []);

  const lowConf = matchAgainstBenchmark(
    {
      nombre_pieza: 'Componente metálico genérico',
      categoria_automotriz: 'Frenos',
      fabricante_visible: null,
      referencia_visible: null,
      caracteristicas_fisicas: [],
      vehiculos_compatibles: [],
      estado_identificacion: 'incierta',
    },
    catalog
  );
  assert.ok(lowConf.length > 0);
  assert.equal(lowConf[0].nivel_confianza, 'incierta');
});

test('evaluateBenchmark calcula Top-1, Top-5, Precision, Recall, F1 y matriz de confusión', () => {
  const evalCases = [
    {
      caso: 'Ángulo frontal con referencia parcial',
      expected_sku: 'FR-101',
      expected_categoria: 'Frenos',
      ai_observation: {
        nombre_pieza: 'Pastillas de freno',
        categoria_automotriz: 'Frenos',
        fabricante_visible: 'Frenotec',
        referencia_visible: 'FT-D1729',
        caracteristicas_fisicas: ['semimetálico'],
        vehiculos_compatibles: ['Mazda 3'],
        estado_identificacion: 'confirmada',
      },
    },
    {
      caso: 'Iluminación baja, sin referencia visible, pieza similar',
      expected_sku: 'FR-102',
      expected_categoria: 'Frenos',
      ai_observation: {
        nombre_pieza: 'Disco de freno ventilado',
        categoria_automotriz: 'Frenos',
        fabricante_visible: 'Frenotec',
        referencia_visible: null,
        caracteristicas_fisicas: ['ventilado', '259 mm'],
        vehiculos_compatibles: ['Renault Logan'],
        estado_identificacion: 'coincidencia_probable',
      },
    },
    {
      caso: 'Pieza fuera de catálogo / no reconocida',
      expected_sku: null,
      expected_categoria: 'No reconocida',
      ai_observation: {
        estado_identificacion: 'no_reconocida',
      },
    },
  ];

  const report = evaluateBenchmark(evalCases, catalog);
  assert.equal(report.total_cases, 3);
  assert.equal(report.top1_accuracy, 1);
  assert.equal(report.top5_accuracy, 1);
  assert.equal(report.macro_f1_score, 1);
  assert.ok(report.confusion_matrix.Frenos);
  assert.ok(report.per_category.Frenos);
});

test('analyzeAutopartImage falla con 503 si GEMINI_API_KEY no está configurada', async () => {
  const orig = env.geminiApiKey;
  setVisionProvider(null);
  env.geminiApiKey = '';
  try {
    await assert.rejects(
      () => analyzeAutopartImage({ buffer: Buffer.from('123'), mimeType: 'image/png' }),
      (err) => err.statusCode === 503 && err.code === 'AI_PROVIDER_NOT_CONFIGURED'
    );
  } finally {
    env.geminiApiKey = orig;
  }
});
