const Venta = require('../models/Venta');

async function list(req, res, next) {
  try {
    const ventas = await Venta.findAllDetailed();
    res.json({ ventas });
  } catch (err) {
    next(err);
  }
}

module.exports = { list };
