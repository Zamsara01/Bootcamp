const Campana = require('../models/Campana');

async function list(req, res, next) {
  try {
    const campanas = await Campana.findAllWithRoas();
    res.json({ campanas });
  } catch (err) {
    next(err);
  }
}

module.exports = { list };
