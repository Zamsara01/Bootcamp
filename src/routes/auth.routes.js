const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getPool } = require('../db/pool');
const { env } = require('../config/env');
const { authenticate } = require('../middlewares/auth');
const { AppError } = require('../utils/errors');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const { correo, password } = req.body || {};
    if (!correo || !password) {
      throw new AppError(400, 'Correo y contraseña obligatorios', 'MISSING_CREDENTIALS');
    }

    const pool = getPool();
    const { rows } = await pool.query(
      'SELECT id, correo, nombre, password_hash, rol, activo FROM usuarios WHERE LOWER(correo) = LOWER($1)',
      [String(correo).trim()]
    );

    if (rows.length === 0 || !rows[0].activo) {
      throw new AppError(401, 'Credenciales inválidas o usuario inactivo', 'INVALID_CREDENTIALS');
    }

    const user = rows[0];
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
});

router.get('/me', authenticate, (req, res) => {
  res.json({ usuario: req.user });
});

module.exports = router;
