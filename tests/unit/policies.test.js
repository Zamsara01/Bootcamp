const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateGrossMargin,
  calculateMinimumAllowedPrice,
  calculateDiscountedPrice,
  addCalendarDays,
  isQuoteExpired,
  hasSufficientStock,
} = require('../../src/services/policyService');
const { sanitizeProductByRole } = require('../../src/middlewares/rbac');
const { validateQuoteCompleteness } = require('../../src/services/cotizacionService');

test('Regla de existencias: stock_fisico >= cantidad_solicitada', () => {
  assert.equal(hasSufficientStock(12, 12), true);
  assert.equal(hasSufficientStock(12, 5), true);
  assert.equal(hasSufficientStock(12, 13), false);
  assert.equal(hasSufficientStock(0, 1), false);
});

test('Cálculo de margen bruto y precio mínimo para 20%', () => {
  // costo = 80000, precio = 100000 -> margen = 0.20 (20%)
  assert.equal(calculateGrossMargin(100000, 80000), 0.2);
  assert.equal(calculateMinimumAllowedPrice(80000, 0.2), 100000);
  // costo = 82000, margen 20% -> min = 102500
  assert.equal(calculateMinimumAllowedPrice(82000, 0.2), 102500);
});

test('Descuento por tipo de cliente y vigencia de 15 días', () => {
  assert.equal(calculateDiscountedPrice(100000, 0), 100000);
  assert.equal(calculateDiscountedPrice(100000, 10), 90000);

  const base = '2026-12-01T10:00:00.000Z';
  assert.equal(addCalendarDays(base, 15), '2026-12-16');
  assert.equal(isQuoteExpired('2026-12-16', new Date('2026-12-16T12:00:00Z')), false);
  assert.equal(isQuoteExpired('2026-12-16', new Date('2026-12-17T00:00:01Z')), true);
});

test('Control 2 RBAC: ocultar costo_promedio_cop y margen a cliente y asesor', () => {
  const row = {
    sku: 'FR-101',
    producto: 'Pastillas',
    categoria: 'Frenos',
    precio_cop: 128000,
    marca: 'Frenotec',
    garantia_meses: 6,
    stock_fisico: 12,
    costo_promedio_cop: 82000,
  };

  const clienteView = sanitizeProductByRole(row, 'cliente');
  const asesorView = sanitizeProductByRole(row, 'asesor');
  const gerenciaView = sanitizeProductByRole(row, 'gerencia');

  assert.equal('costo_promedio_cop' in clienteView, false);
  assert.equal('costo_promedio_cop' in asesorView, false);
  assert.equal(gerenciaView.costo_promedio_cop, 82000);
  assert.ok(gerenciaView.margen_bruto > 0.3);
});

test('Control 3: validación de completitud y Ley 1581 obligatoria', () => {
  assert.throws(
    () =>
      validateQuoteCompleteness({
        sku: 'FR-101',
        cantidad: 1,
        cliente_nombre: 'Juan',
        cliente_correo: 'juan@test.com',
        tipo_cliente: 'Particular',
        canal: 'WhatsApp',
        autorizacion_ley_1581: false,
      }),
    /autorizacion_ley_1581/
  );
});
