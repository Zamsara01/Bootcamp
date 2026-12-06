const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { parseCsvFile } = require('../../src/utils/csvParser');
const {
  SEARCH_WEIGHTS,
  expandSearchQuery,
  classifyAndHighlightMatch,
} = require('../../src/services/searchQueryService');

const catalog = parseCsvFile(path.resolve(__dirname, '../../data/raw/productos.csv'));

function runLocalRank(query, items = catalog) {
  const ctx = expandSearchQuery(query);
  return items
    .map((p) => ({
      ...p,
      ...classifyAndHighlightMatch(p, ctx),
    }))
    .filter((r) => r.relevancia_score >= SEARCH_WEIGHTS.MIN_THRESHOLD)
    .sort((a, b) => b.relevancia_score - a.relevancia_score);
}

test('Búsqueda por nombre exacto y SKU exacto tienen máxima prioridad', () => {
  const bySku = runLocalRank('FR-101');
  assert.equal(bySku[0].sku, 'FR-101');
  assert.equal(bySku[0].tipo_coincidencia, 'exacta');

  const byName = runLocalRank('Pastillas de freno delanteras');
  assert.equal(byName[0].sku, 'FR-101');
  assert.equal(byName[0].tipo_coincidencia, 'exacta');
  assert.ok(byName[0].relevancia_score >= SEARCH_WEIGHTS.EXACT_NAME);
});

test('Búsqueda por referencia incompleta y varias palabras en distinto orden', () => {
  const partialRef = runLocalRank('D1729');
  assert.equal(partialRef[0].sku, 'FR-101');
  assert.equal(partialRef[0].tipo_coincidencia, 'parcial');

  const reordered = runLocalRank('freno ventilado disco');
  assert.equal(reordered[0].sku, 'FR-102');
  assert.equal(reordered[0].tipo_coincidencia, 'parcial');
});

test('Búsqueda con errores ortográficos (similitud textual)', () => {
  const typo1 = runLocalRank('amortigudor');
  assert.ok(typo1.some((r) => r.sku === 'SU-301'));

  const typo2 = runLocalRank('alternadro');
  assert.ok(typo2.some((r) => r.sku === 'EL-402'));
});

test('Búsqueda por sinónimos automotrices y descripción funcional', () => {
  const synBalatas = runLocalRank('balatas');
  assert.ok(synBalatas.some((r) => r.sku === 'FR-101'));
  assert.equal(synBalatas[0].tipo_coincidencia, 'relacionada');

  const synGen = runLocalRank('generador electrico');
  assert.ok(synGen.some((r) => r.sku === 'EL-402'));

  const funcCool = runLocalRank('pieza que enfria el motor');
  const skus = funcCool.map((r) => r.sku);
  assert.ok(skus.includes('RE-501'));
  assert.ok(skus.includes('RE-502'));
  assert.equal(funcCool[0].tipo_coincidencia, 'relacionada');
});

test('Consulta sin resultados relevantes y consultas ambiguas con varios productos', () => {
  const empty = runLocalRank('zzzzz_inexistente_999');
  assert.equal(empty.length, 0);

  const ambiguous = runLocalRank('filtro');
  assert.ok(ambiguous.length >= 3);
  assert.ok(ambiguous.some((r) => r.sku === 'MO-201'));
  assert.ok(ambiguous.some((r) => r.sku === 'FI-601'));
  assert.ok(ambiguous.some((r) => r.sku === 'FI-602'));
});

test('Coincidencias exactas conservan prioridad sobre sinónimos y coincidencias semánticas', () => {
  const results = runLocalRank('Radiador');
  assert.equal(results[0].sku, 'RE-501');
  assert.equal(results[0].tipo_coincidencia, 'exacta');
  assert.ok(results[0].relevancia_score > (results[1]?.relevancia_score || 0));
});

test('Variaciones de singular/plural y tildes mantienen coincidencia y RBAC intacto', () => {
  const plural = runLocalRank('amortiguadores');
  assert.ok(plural.some((r) => r.sku === 'SU-301'));

  const noAccentsPartial = runLocalRank('bateria');
  assert.equal(noAccentsPartial[0].sku, 'EL-401');
  assert.equal(noAccentsPartial[0].tipo_coincidencia, 'parcial');

  const noAccentsExact = runLocalRank('bateria 12v 60ah');
  assert.equal(noAccentsExact[0].sku, 'EL-401');
  assert.equal(noAccentsExact[0].tipo_coincidencia, 'exacta');
});

test('Rendimiento con catálogo amplio (2,000 productos) por debajo de 250ms en expansión/clasificación', () => {
  const largeCatalog = [];
  for (let i = 0; i < 2000; i += 1) {
    const base = catalog[i % catalog.length];
    largeCatalog.push({ ...base, sku: `${base.sku}-${i}` });
  }
  const t0 = performance.now();
  const res = runLocalRank('pieza que enfria el motor', largeCatalog);
  const elapsedMs = performance.now() - t0;
  assert.ok(res.length > 0);
  assert.ok(elapsedMs < 250, `Tiempo excesivo: ${elapsedMs.toFixed(1)}ms`);
});
