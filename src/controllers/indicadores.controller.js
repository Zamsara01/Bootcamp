const { getDashboardIndicators } = require('../services/indicadoresService');

async function getIndicators(req, res, next) {
  try {
    const indicators = await getDashboardIndicators(req.user.rol);
    res.json(indicators);
  } catch (err) {
    next(err);
  }
}

module.exports = { getIndicators };
