const { getPool } = require('../config/database');

const Campana = {
  async findAllWithRoas(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT *,
             CASE WHEN inversion_cop > 0
               THEN ROUND((valor_ventas_con_origen_cop / inversion_cop)::numeric, 2)
               ELSE 0
             END AS roas
      FROM campanas
      ORDER BY campana_id ASC
    `);
    return rows;
  },
};

module.exports = Campana;
