const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../../src/app');
const { getPool } = require('../../src/config/database');
const { runMigrations } = require('../../src/db/migrate');
const { seedDatabase } = require('../../src/db/seed');
const { env } = require('../../src/config/env');

let clienteToken;
let asesorToken;
let gerenciaToken;

test.before(async () => {
  await runMigrations();
  await seedDatabase();

  const [cRes, aRes, gRes] = await Promise.all([
    request(app).post('/api/auth/login').send({ correo: 'cliente@carsystem.test', password: env.defaultTestPassword }),
    request(app).post('/api/auth/login').send({ correo: 'asesor@carsystem.test', password: env.defaultTestPassword }),
    request(app).post('/api/auth/login').send({ correo: 'gerencia@carsystem.test', password: env.defaultTestPassword }),
  ]);

  clienteToken = cRes.body.token;
  asesorToken = aRes.body.token;
  gerenciaToken = gRes.body.token;
});

test('E2E-01: Flujo completo Cliente -> Catálogo -> Rama A -> Cierre Asesor -> Descuento Stock en BD', async () => {
  const pool = getPool();
  const invBefore = await pool.query("SELECT stock_fisico FROM inventario WHERE sku = 'FR-101'");
  const stockInicial = Number(invBefore.rows[0].stock_fisico);

  const catRes = await request(app)
    .get('/api/productos?q=balatas')
    .set('Authorization', `Bearer ${clienteToken}`);
  assert.equal(catRes.status, 200);
  assert.ok(catRes.body.productos.some((p) => p.sku === 'FR-101'));
  assert.equal(catRes.body.productos[0].costo_promedio_cop, undefined);

  const quoteRes = await request(app)
    .post('/api/cotizaciones')
    .set('Authorization', `Bearer ${clienteToken}`)
    .send({
      sku: 'FR-101',
      cantidad: 1,
      cliente_nombre: 'Cliente E2E',
      cliente_correo: 'cliente@carsystem.test',
      tipo_cliente: 'Particular',
      canal: 'Web',
      autorizacion_ley_1581: true,
      autoriza_seguimiento: false,
    });
  assert.equal(quoteRes.status, 201);
  assert.equal(quoteRes.body.cotizacion.estado, 'Respondida');
  const cotId = quoteRes.body.cotizacion.id_cotizacion;

  const closeRes = await request(app)
    .post(`/api/cotizaciones/${cotId}/cerrar`)
    .set('Authorization', `Bearer ${asesorToken}`)
    .send({ estado: 'Ganada', motivo_cierre: 'Prueba E2E exitosa' });
  assert.equal(closeRes.status, 200);
  assert.equal(closeRes.body.cotizacion.estado, 'Ganada');

  const invAfter = await pool.query("SELECT stock_fisico FROM inventario WHERE sku = 'FR-101'");
  assert.equal(Number(invAfter.rows[0].stock_fisico), stockInicial - 1);
});

test('E2E-02: Control RBAC y reglas de negocio rechazan accesos no autorizados e incompletos', async () => {
  const unauth = await request(app).get('/api/indicadores');
  assert.equal(unauth.status, 401);

  const forbiddenProd = await request(app)
    .post('/api/productos')
    .set('Authorization', `Bearer ${asesorToken}`)
    .send({ sku: 'XX-999', producto: 'Test', categoria: 'Frenos', marca: 'Test', precio_cop: 10000 });
  assert.equal(forbiddenProd.status, 403);

  const missingLey1581 = await request(app)
    .post('/api/cotizaciones')
    .set('Authorization', `Bearer ${clienteToken}`)
    .send({
      sku: 'FR-101',
      cantidad: 1,
      cliente_nombre: 'Cliente Sin Consentimiento',
      cliente_correo: 'cliente@carsystem.test',
      tipo_cliente: 'Particular',
      canal: 'Web',
      autorizacion_ley_1581: false,
    });
  assert.equal(missingLey1581.status, 400);

  const kbGerencia = await request(app)
    .get('/api/base-conocimiento')
    .set('Authorization', `Bearer ${gerenciaToken}`);
  assert.equal(kbGerencia.status, 200);
  assert.ok(kbGerencia.body.base_conocimiento.length >= 10);
});
