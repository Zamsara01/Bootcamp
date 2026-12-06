const Publicacion = require('../models/Publicacion');

async function list(req, res, next) {
  try {
    const publicaciones = await Publicacion.findAllDetailed();
    res.json({ publicaciones });
  } catch (err) {
    next(err);
  }
}

module.exports = { list };
