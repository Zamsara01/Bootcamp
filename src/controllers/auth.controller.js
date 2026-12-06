const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const { env } = require('../config/env');
const { AppError } = require('../utils/errors');

async function login(req, res, next) {
  try {
    const { correo, password } = req.body || {};
    if (!correo || !password) {
      throw new AppError(400, 'Correo y contraseña obligatorios', 'MISSING_CREDENTIALS');
    }

    const user = await Usuario.findByEmail(correo);
    if (!user || !user.activo) {
      throw new AppError(401, 'Credenciales inválidas o usuario inactivo', 'INVALID_CREDENTIALS');
    }

    const ok = await bcrypt.compare(String(password), user.password_hash);
    if (!ok) {
      throw new AppError(401, 'Credenciales inválidas o usuario inactivo', 'INVALID_CREDENTIALS');
    }

    const token = jwt.sign(
      { sub: user.id, correo: user.correo, nombre: user.nombre, rol: user.rol },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    res.json({
      token,
      usuario: {
        id: user.id,
        correo: user.correo,
        nombre: user.nombre,
        rol: user.rol,
      },
    });
  } catch (err) {
    next(err);
  }
}

function me(req, res) {
  res.json({ usuario: req.user });
}

module.exports = { login, me };
