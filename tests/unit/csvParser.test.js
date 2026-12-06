const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { parseCsvFile } = require('../../src/utils/csvParser');

test('parseCsvFile carga los CSVs reales de data/raw/', () => {
  const productos = parseCsvFile(path.resolve(__dirname, '../../data/raw/productos.csv'));
  const inventario = parseCsvFile(path.resolve(__dirname, '../../data/raw/inventario.csv'));
  const cotizaciones = parseCsvFile(path.resolve(__dirname, '../../data/raw/cotizaciones.csv'));

  assert.equal(productos.length, 12);
  assert.equal(inventario.length, 12);
  assert.equal(cotizaciones.length, 96);
  assert.equal(productos[0].sku, 'FR-101');
  assert.equal(inventario[0].stock_fisico, '12');
});
