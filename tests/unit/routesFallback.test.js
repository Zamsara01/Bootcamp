const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../../src/app');

test('Rutas amigables sirven index.html y /api/* inexistente retorna 404 JSON', async () => {
  for (const route of ['/login', '/register', '/dashboard', '/catalogo', '/catalogo/FR-101', '/identificacion-ia', '/cotizaciones', '/configuracion']) {
    const res = await request(app).get(route);
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/html/);
  }

  const api404 = await request(app).get('/api/ruta-inexistente');
  assert.equal(api404.status, 404);
  assert.equal(api404.body.error.code, 'NOT_FOUND');

  const asset404 = await request(app).get('/archivo-no-existe.js');
  assert.equal(asset404.status, 404);
});
