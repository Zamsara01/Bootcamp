const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appSource = fs.readFileSync(path.join(__dirname, '../../public/app.js'), 'utf8');

function rolesFor(moduleId) {
  const match = appSource.match(new RegExp(`id: '${moduleId}'[\\s\\S]*?roles: \\[([^\\]]+)\\]`));
  return match ? [...match[1].matchAll(/'([^']+)'/g)].map((role) => role[1]) : [];
}

function navigateFor(role, moduleId) {
  const allowed = ['dashboard', 'productos', 'nuevo_producto', 'identificacion_ia', 'campanas', 'publicaciones']
    .filter((id) => rolesFor(id).includes(role));
  return allowed.includes(moduleId) ? moduleId : allowed[0];
}

test('gerencia no tiene los módulos removidos y las URLs recaen en dashboard', () => {
  for (const moduleId of ['productos', 'nuevo_producto', 'identificacion_ia']) {
    assert.equal(rolesFor(moduleId).includes('gerencia'), false);
    assert.equal(navigateFor('gerencia', moduleId), 'dashboard');
  }
});

test('asesor no tiene los módulos removidos y las URLs recaen en dashboard', () => {
  for (const moduleId of ['campanas', 'publicaciones', 'productos', 'identificacion_ia']) {
    assert.equal(rolesFor(moduleId).includes('asesor'), false);
    assert.equal(navigateFor('asesor', moduleId), 'dashboard');
  }
});

test('cliente conserva catálogo e identificación IA', () => {
  assert.equal(rolesFor('productos').includes('cliente'), true);
  assert.equal(rolesFor('identificacion_ia').includes('cliente'), true);
});

test('todos los roles autenticados tienen acceso a Contáctanos', () => {
  assert.deepEqual(rolesFor('contacto'), ['cliente', 'asesor', 'gerencia']);
});
