const BaseConocimiento = require('../models/BaseConocimiento');
const { AppError } = require('../utils/errors');

async function list(req, res, next) {
  try {
    const items = await BaseConocimiento.findAllActive();
    res.json({ base_conocimiento: items });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const categoria = String(req.body?.categoria || '').trim();
    const pregunta = String(req.body?.pregunta || '').trim();
    const respuesta = String(req.body?.respuesta || '').trim();
    if (!categoria || !pregunta || !respuesta) {
      throw new AppError(400, 'categoria, pregunta y respuesta son obligatorios', 'INVALID_KB_ENTRY');
    }
    const item = await BaseConocimiento.create({ categoria, pregunta, respuesta });
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create };
