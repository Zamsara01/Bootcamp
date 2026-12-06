const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const { env } = require('../config/env');
const { AppError } = require('../utils/errors');
const { recordAudit } = require('../services/auditService');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegistrationInput(body) {
  const nombre = typeof body?.nombre === 'string' ? body.nombre.trim() : '';
  const correo = typeof body?.correo === 'string' ? body.correo.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const confirm = typeof body?.confirmPassword === 'string' ? body.confirmPassword : undefined;

  if (nombre.length < 2 || nombre.length > 100) {
    throw new AppError(400, 'El nombre completo debe tener entre 2 y 100 caracteres', 'INVALID_NAME');
  }
  if (!EMAIL_RE.test(correo)) {
    throw new AppError(400, 'El correo electrónico no es válido', 'INVALID_EMAIL');
  }
  if (password.length < 8) {
    throw new AppError(400, 'La contraseña debe tener al menos 8 caracteres', 'WEAK_PASSWORD');
  }
  if (confirm !== undefined && password !== confirm) {
    throw new AppError(400, 'Las contraseñas no coinciden', 'PASSWORD_MISMATCH');
  }
  return { nombre, correo, password };
}

async function register(req, res, next) {
  try {
    const { nombre, correo, password } = validateRegistrationInput(req.body || {});

    const existing = await Usuario.findByEmail(correo);
    if (existing) {
      throw new AppError(409, 'Ya existe una cuenta registrada con este correo', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Seguridad: el registro público SIEMPRE asigna rol 'cliente'
    const user = await Usuario.create({
      correo,
      nombre,
      passwordHash,
      rol: 'cliente',
    });

    await recordAudit({
      usuarioCorreo: user.correo,
      rol: user.rol,
      entidad: 'usuarios',
      entidadId: user.id,
      accion: 'REGISTER_USER',
      datosNuevos: { correo: user.correo, nombre: user.nombre, rol: user.rol },
    });

    const token = jwt.sign(
      { sub: user.id, correo: user.correo, nombre: user.nombre, rol: user.rol },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    res.status(201).json({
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

module.exports = { validateRegistrationInput, register, login, me };
