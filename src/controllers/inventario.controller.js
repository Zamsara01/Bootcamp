const Inventario = require('../models/Inventario');

async function list(req, res, next) {
  try {
    const rows = await Inventario.findAllWithAlerts();
    const inventario = rows.map((r) => {
      if (req.user.rol !== 'gerencia') {
        const copy = { ...r };
        delete copy.costo_promedio_cop;
        return copy;
      }
      return r;
    });
    res.json({ inventario });
  } catch (err) {
    next(err);
  }
}

module.exports = { list };
