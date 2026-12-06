const test = require('node:test');
const assert = require('node:assert/strict');
const { validateRegistrationInput } = require('../../src/controllers/auth.controller');

test('validateRegistrationInput valida nombre, correo, longitud y coincidencia de contraseña', () => {
  assert.throws(() => validateRegistrationInput({ nombre: 'A', correo: 'a@b.com', password: 'Password123' }), /nombre/i);
  assert.throws(() => validateRegistrationInput({ nombre: 'Ana Perez', correo: 'no-es-correo', password: 'Password123' }), /correo/i);
  assert.throws(() => validateRegistrationInput({ nombre: 'Ana Perez', correo: 'ana@test.com', password: '123' }), /8 caracteres/);
  assert.throws(
    () => validateRegistrationInput({ nombre: 'Ana Perez', correo: 'ana@test.com', password: 'Password123', confirmPassword: 'OtraPassword' }),
    /no coinciden/i
  );

  const ok = validateRegistrationInput({
    nombre: '  Ana Pérez  ',
    correo: '  ANA@Test.COM ',
    password: 'Password123',
    confirmPassword: 'Password123',
  });
  assert.equal(ok.nombre, 'Ana Pérez');
  assert.equal(ok.correo, 'ana@test.com');
});
