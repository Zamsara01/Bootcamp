const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { parseCsvFile } = require('../../src/utils/csvParser');
const { PRODUCT_IMAGE_MAP } = require('../../src/db/productImageMap');

test('PRODUCT_IMAGE_MAP apunta a SKUs reales y archivos existentes en public/assets/images/productos/', () => {
  const productos = parseCsvFile(path.resolve(__dirname, '../../data/raw/productos.csv'));
  const validSkus = new Set(productos.map((p) => p.sku));

  const entries = Object.entries(PRODUCT_IMAGE_MAP);
  assert.equal(entries.length, 9);

  for (const [sku, info] of entries) {
    assert.ok(validSkus.has(sku), `SKU ${sku} debe existir en productos.csv`);
    assert.ok(info.url.startsWith('/assets/images/productos/'));
    const diskPath = path.resolve(__dirname, '../../public', info.url.slice(1));
    assert.ok(fs.existsSync(diskPath), `Archivo faltante en disco: ${diskPath}`);
  }
});
