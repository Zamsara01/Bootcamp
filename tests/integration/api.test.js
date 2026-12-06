const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

// Garantiza configuración de prueba explícita si NODE_ENV=production está activo sin variables de test
if (!process.env.WEBHOOK_TOKEN || !process.env.WEBHOOK_TOKEN.trim()) {
  process.env.WEBHOOK_TOKEN = 'test-webhook-token-integration';
}
if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
  process.env.JWT_SECRET = 'test-jwt-secret-integration';
}

const { runMigrations } = require('../../src/db/migrate');
const { seedDatabase } = require('../../src/db/seed');
const { closePool, getPool } = require('../../src/db/pool');
const { env } = require('../../src/config/env');
const app = require('../../src/app');

let asesorToken;
let gerenciaToken;
let clienteToken;

test.before(async () => {
  await runMigrations();
  await seedDatabase();

  const login = async (correo) => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ correo, password: env.defaultTestPassword });
    assert.equal(res.status, 200);
    return res.body.token;
  };

  clienteToken = await login('cliente@carsystem.test');
  asesorToken = await login('asesor@carsystem.test');
  gerenciaToken = await login('gerencia@carsystem.test');
});

test.after(async () => {
  await closePool();
});

test('Health y Readiness responden correctamente con PostgreSQL conectado', async () => {
  const h = await request(app).get('/health');
  assert.equal(h.status, 200);
  const r = await request(app).get('/ready');
  assert.equal(r.status, 200);
  assert.equal(r.body.database, 'connected');
});

test('Control 1 y 2: Acceso sin token (401) y aislamiento de costos por rol', async () => {
  const unauth = await request(app).get('/api/productos');
  assert.equal(unauth.status, 401);

  const prodCliente = await request(app)
    .get('/api/productos/FR-101')
    .set('Authorization', `Bearer ${clienteToken}`);
  assert.equal(prodCliente.status, 200);
  assert.equal('costo_promedio_cop' in prodCliente.body.producto, false);

  const prodGerencia = await request(app)
    .get('/api/productos/FR-101')
    .set('Authorization', `Bearer ${gerenciaToken}`);
  assert.equal(prodGerencia.status, 200);
  assert.equal(prodGerencia.body.producto.costo_promedio_cop, 82000);

  const denyPrice = await request(app)
    .patch('/api/productos/FR-101/precio')
    .set('Authorization', `Bearer ${asesorToken}`)
    .send({ precio_cop: 130000 });
  assert.equal(denyPrice.status, 403);
});

test('Spec 001: Completitud, Rama A automática y Cierre con descuento transaccional', async () => {
  const incomplete = await request(app)
    .post('/api/cotizaciones')
    .set('Authorization', `Bearer ${asesorToken}`)
    .send({ sku: 'FR-101', cantidad: 1 });
  assert.equal(incomplete.status, 400);

  const ramaA = await request(app)
    .post('/api/cotizaciones')
    .set('Authorization', `Bearer ${asesorToken}`)
    .send({
      sku: 'FR-102',
      cantidad: 1,
      cliente_nombre: 'Taller Test',
      cliente_correo: 'cliente@carsystem.test',
      tipo_cliente: 'Taller',
      canal: 'WhatsApp',
      autorizacion_ley_1581: true,
    });
  assert.equal(ramaA.status, 201);
  assert.equal(ramaA.body.cotizacion.estado, 'Respondida');
  assert.equal(ramaA.body.cotizacion.respondida_por, 'automatica');

  const closeNoReason = await request(app)
    .post(`/api/cotizaciones/${ramaA.body.cotizacion.id_cotizacion}/cerrar`)
    .set('Authorization', `Bearer ${asesorToken}`)
    .send({ estado: 'Ganada' });
  assert.equal(closeNoReason.status, 400);

  const invBefore = await getPool().query("SELECT stock_fisico FROM inventario WHERE sku = 'FR-102'");
  const closeOk = await request(app)
    .post(`/api/cotizaciones/${ramaA.body.cotizacion.id_cotizacion}/cerrar`)
    .set('Authorization', `Bearer ${asesorToken}`)
    .send({ estado: 'Ganada', motivo_cierre: 'Aceptó precio' });
  assert.equal(closeOk.status, 200);
  assert.equal(closeOk.body.cotizacion.estado, 'Ganada');

  const invAfter = await getPool().query("SELECT stock_fisico FROM inventario WHERE sku = 'FR-102'");
  assert.equal(invAfter.rows[0].stock_fisico, invBefore.rows[0].stock_fisico - 1);
});

test('Spec 003: Webhooks AppSheet/Make idempotentes y bloqueo Control 8 a Gemini', async () => {
  // 1. Sin secreto -> 401
  const unauth = await request(app)
    .post('/api/webhooks/appsheet/cotizaciones')
    .send({});
  assert.equal(unauth.status, 401);

  // 2. Secreto incorrecto -> 401
  const wrongSecret = await request(app)
    .post('/api/webhooks/appsheet/cotizaciones')
    .set('X-Webhook-Token', 'secreto-incorrecto')
    .set('X-Idempotency-Key', `wrong-${Date.now()}`)
    .send({});
  assert.equal(wrongSecret.status, 401);

  // 3. Evento malformado (sin X-Idempotency-Key o payload incompleto) -> 400
  const missingKey = await request(app)
    .post('/api/webhooks/appsheet/cotizaciones')
    .set('X-Webhook-Token', env.webhookToken)
    .send({ sku: 'FR-101' });
  assert.equal(missingKey.status, 400);

  const malformed = await request(app)
    .post('/api/webhooks/appsheet/cotizaciones')
    .set('X-Webhook-Token', env.webhookToken)
    .set('X-Idempotency-Key', `bad-payload-${Date.now()}`)
    .send({ sku: 'FR-101', cantidad: 1, autorizacion_ley_1581: false });
  assert.equal(malformed.status, 400);

  const idemKey = `test-appsheet-${Date.now()}`;
  const payload = {
    sku: 'FR-101',
    cantidad: 999, // fuerza Rama B (sin existencias)
    cliente_nombre: 'Cliente AppSheet',
    cliente_correo: 'appsheet@carsystem.test',
    tipo_cliente: 'Particular',
    canal: 'Instagram',
    autorizacion_ley_1581: true,
    autoriza_seguimiento: true,
  };

  const first = await request(app)
    .post('/api/webhooks/appsheet/cotizaciones')
    .set('X-Webhook-Token', env.webhookToken)
    .set('X-Idempotency-Key', idemKey)
    .send(payload);
  assert.equal(first.status, 201);
  assert.equal(first.body.ruta, 'RAMA_B_BANDEJA_ASESOR');
  assert.equal(first.body.idempotent_replay, false);

  const replay = await request(app)
    .post('/api/webhooks/appsheet/cotizaciones')
    .set('X-Webhook-Token', env.webhookToken)
    .set('X-Idempotency-Key', idemKey)
    .send(payload);
  assert.equal(replay.status, 200);
  assert.equal(replay.body.idempotent_replay, true);
  assert.equal(replay.body.cotizacion.id_cotizacion, first.body.cotizacion.id_cotizacion);

  // Control 8: Gemini intenta fijar precio -> 422
  const geminiViolation = await request(app)
    .post('/api/webhooks/make/gemini-borrador')
    .set('X-Webhook-Token', env.webhookToken)
    .set('X-Idempotency-Key', `gem-bad-${Date.now()}`)
    .send({
      id_cotizacion: first.body.cotizacion.id_cotizacion,
      urgencia: 'Alta',
      borrador_ia: 'Borrador',
      precio_cotizado: 50000,
    });
  assert.equal(geminiViolation.status, 422);

  // Gemini válido
  const geminiOk = await request(app)
    .post('/api/webhooks/make/gemini-borrador')
    .set('X-Webhook-Token', env.webhookToken)
    .set('X-Idempotency-Key', `gem-ok-${Date.now()}`)
    .send({
      id_cotizacion: first.body.cotizacion.id_cotizacion,
      urgencia: 'Alta',
      borrador_ia: 'Estimado cliente, un asesor confirmará disponibilidad y precio.',
    });
  assert.equal(geminiOk.status, 200);
  assert.equal(geminiOk.body.cotizacion.urgencia, 'Alta');
});

test('Spec 004: Administración dinámica de políticas y auditoría', async () => {
  const upd = await request(app)
    .put('/api/politicas/vigencia_dias')
    .set('Authorization', `Bearer ${gerenciaToken}`)
    .send({ valor: 20 });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.politica.valor, '20');

  // Restaurar a 15
  await request(app)
    .put('/api/politicas/vigencia_dias')
    .set('Authorization', `Bearer ${gerenciaToken}`)
    .send({ valor: 15 });

  const aud = await request(app)
    .get('/api/politicas/auditoria/logs?entidad=configuracion_negocio')
    .set('Authorization', `Bearer ${gerenciaToken}`);
  assert.equal(aud.status, 200);
  assert.ok(aud.body.auditoria.length >= 2);
});
