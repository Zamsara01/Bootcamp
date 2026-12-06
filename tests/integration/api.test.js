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
const { setVisionProvider } = require('../../src/services/ai/visionProvider');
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

test('Catálogo: edición completa por gerencia, RBAC vendedor/anónimo, carga de imagen y auditoría', async () => {
  const pngBuf = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);

  // 1. Usuario sin autenticación no puede modificar productos
  const noAuthEdit = await request(app)
    .put('/api/productos/FR-101')
    .send({ producto: 'Hack' });
  assert.equal(noAuthEdit.status, 401);

  // 2. Vendedor (asesor) no puede editar productos ni subir imágenes
  const asesorEdit = await request(app)
    .put('/api/productos/FR-101')
    .set('Authorization', `Bearer ${asesorToken}`)
    .send({ producto: 'Modificado por vendedor' });
  assert.equal(asesorEdit.status, 403);

  const asesorImg = await request(app)
    .post('/api/productos/FR-101/imagen')
    .set('Authorization', `Bearer ${asesorToken}`)
    .attach('imagen', pngBuf, 'test.png');
  assert.equal(asesorImg.status, 403);

  // 3. Gerente puede editar detalles de un producto existente
  const orig = await request(app)
    .get('/api/productos/FR-101')
    .set('Authorization', `Bearer ${gerenciaToken}`);
  assert.equal(orig.status, 200);

  const edited = await request(app)
    .put('/api/productos/FR-101')
    .set('Authorization', `Bearer ${gerenciaToken}`)
    .send({ especificacion: 'Especificación actualizada en prueba' });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.producto.especificacion, 'Especificación actualizada en prueba');

  // 4. Rechazo de archivo no permitido (ej. .exe / texto)
  const badExt = await request(app)
    .post('/api/productos/FR-101/imagen')
    .set('Authorization', `Bearer ${gerenciaToken}`)
    .attach('imagen', Buffer.from('#!/bin/sh'), 'script.sh');
  assert.equal(badExt.status, 400);

  // 5. Gerente sube imagen válida y aparece en catálogo
  const upOk = await request(app)
    .post('/api/productos/FR-101/imagen')
    .set('Authorization', `Bearer ${gerenciaToken}`)
    .attach('imagen', pngBuf, 'pastillas.png');
  assert.equal(upOk.status, 200);
  assert.ok(upOk.body.producto.imagen_url.startsWith('/uploads/productos/'));

  const served = await request(app).get(upOk.body.producto.imagen_url);
  assert.equal(served.status, 200);

  // 6. Verificar auditoría de producto
  const audProd = await request(app)
    .get('/api/politicas/auditoria/logs?entidad=productos')
    .set('Authorization', `Bearer ${gerenciaToken}`);
  assert.equal(audProd.status, 200);
  assert.ok(audProd.body.auditoria.some((a) => a.entidad_id === 'FR-101' && a.accion === 'UPDATE_PRODUCT_IMAGE'));

  // 7. Limpiar imagen de prueba (productos sin imagen siguen funcionando)
  const delImg = await request(app)
    .delete('/api/productos/FR-101/imagen')
    .set('Authorization', `Bearer ${gerenciaToken}`);
  assert.equal(delImg.status, 200);
  assert.equal(delImg.body.producto.imagen_url, null);
});

test('Auth Register: crea usuario como cliente, bloquea duplicados (409) y evita escalamiento de rol', async () => {
  const email = `nuevo.${Date.now()}@carsystem.test`;
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      nombre: 'Nuevo Cliente',
      correo: email,
      password: 'Password2026!',
      confirmPassword: 'Password2026!',
      rol: 'gerencia', // intento de escalamiento debe ser ignorado
    });
  assert.equal(res.status, 201);
  assert.equal(res.body.usuario.rol, 'cliente');
  assert.ok(res.body.token);

  const dup = await request(app)
    .post('/api/auth/register')
    .send({
      nombre: 'Otro',
      correo: email,
      password: 'Password2026!',
      confirmPassword: 'Password2026!',
    });
  assert.equal(dup.status, 409);

  const forbidden = await request(app)
    .put('/api/productos/FR-101')
    .set('Authorization', `Bearer ${res.body.token}`)
    .send({ producto: 'No permitido' });
  assert.equal(forbidden.status, 403);
});

test('IA Autopartes: protección de endpoints, rechazo de archivos, flujo conocido/desconocido y confirmación', async () => {
  const pngBuf = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);

  // 1. Sin autenticación -> 401
  const noAuth = await request(app).post('/api/ia/autopartes/analizar');
  assert.equal(noAuth.status, 401);

  // 2. Archivo no permitido -> 400
  const badFile = await request(app)
    .post('/api/ia/autopartes/analizar')
    .set('Authorization', `Bearer ${clienteToken}`)
    .attach('imagen', Buffer.from('#!/bin/sh'), 'evil.sh');
  assert.equal(badFile.status, 400);

  // 3. Simular error de proveedor Gemini (sin clave configurada) -> 503
  const origKey = env.geminiApiKey;
  env.geminiApiKey = '';
  setVisionProvider(null);
  const noKeyRes = await request(app)
    .post('/api/ia/autopartes/analizar')
    .set('Authorization', `Bearer ${clienteToken}`)
    .attach('imagen', pngBuf, 'pieza.png');
  assert.equal(noKeyRes.status, 503);
  env.geminiApiKey = origKey;

  // 4. Análisis de pieza conocida (usando provider desacoplado de prueba)
  setVisionProvider(async () => ({
    nombre_pieza: 'Pastillas de freno delanteras',
    categoria_automotriz: 'Frenos',
    tipo_componente: 'Pastillas',
    fabricante_visible: 'Frenotec',
    referencia_visible: 'FT-D1729',
    caracteristicas_fisicas: ['semimetálico', 'sensor acústico'],
    material_aparente: 'Compuesto semimetálico',
    funcion_vehiculo: 'Frenado delantero',
    vehiculos_compatibles: ['Mazda 3'],
    caracteristicas_diferenciadoras: ['Juego x4'],
    estado_identificacion: 'confirmada',
    confianza_cualitativa: 'alta',
  }));

  const okRes = await request(app)
    .post('/api/ia/autopartes/analizar')
    .set('Authorization', `Bearer ${clienteToken}`)
    .attach('imagen', pngBuf, 'pastilla.png');
  assert.equal(okRes.status, 201);
  assert.equal(okRes.body.identificacion.coincidencias[0].sku, 'FR-101');

  // 5. Confirmar coincidencia y verificar registro
  const confirmRes = await request(app)
    .post(`/api/ia/autopartes/${okRes.body.identificacion.id}/confirmar`)
    .set('Authorization', `Bearer ${clienteToken}`)
    .send({ decision: 'confirmada', sku_confirmado: 'FR-101' });
  assert.equal(confirmRes.status, 200);
  assert.equal(confirmRes.body.identificacion.sku_confirmado, 'FR-101');

  // 6. Pieza no reconocida
  setVisionProvider(async () => ({
    nombre_pieza: null,
    estado_identificacion: 'no_reconocida',
    confianza_cualitativa: 'baja',
  }));
  const unkRes = await request(app)
    .post('/api/ia/autopartes/analizar')
    .set('Authorization', `Bearer ${clienteToken}`)
    .attach('imagen', pngBuf, 'borrosa.png');
  assert.equal(unkRes.status, 201);
  assert.equal(unkRes.body.identificacion.estado_identificacion, 'no_reconocida');
  assert.deepEqual(unkRes.body.identificacion.coincidencias, []);

  setVisionProvider(null);
});

test('Búsqueda híbrida en catálogo: exacta, sinónimos, descripción funcional, errores ortográficos y sin resultados', async () => {
  const exact = await request(app)
    .get('/api/productos?q=FR-101')
    .set('Authorization', `Bearer ${clienteToken}`);
  assert.equal(exact.status, 200);
  assert.equal(exact.body.productos[0].sku, 'FR-101');
  assert.equal(exact.body.productos[0].tipo_coincidencia, 'exacta');

  const syn = await request(app)
    .get('/api/productos?q=balatas')
    .set('Authorization', `Bearer ${clienteToken}`);
  assert.equal(syn.status, 200);
  assert.ok(syn.body.productos.some((p) => p.sku === 'FR-101'));

  const func = await request(app)
    .get('/api/productos?q=pieza%20que%20enfria%20el%20motor')
    .set('Authorization', `Bearer ${clienteToken}`);
  assert.equal(func.status, 200);
  assert.ok(func.body.productos.some((p) => p.sku === 'RE-501'));

  const typo = await request(app)
    .get('/api/productos?q=amortigudor')
    .set('Authorization', `Bearer ${clienteToken}`);
  assert.equal(typo.status, 200);
  assert.ok(typo.body.productos.some((p) => p.sku === 'SU-301'));

  const empty = await request(app)
    .get('/api/productos?q=zzzz_no_existe_999')
    .set('Authorization', `Bearer ${clienteToken}`);
  assert.equal(empty.status, 200);
  assert.equal(empty.body.productos.length, 0);
});
