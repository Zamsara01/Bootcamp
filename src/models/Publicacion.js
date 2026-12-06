const { getPool } = require('../config/database');

const Publicacion = {
  async findAllDetailed(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(`
      SELECT pub.*, cmp.nombre AS nombre_campana
      FROM publicaciones pub
      LEFT JOIN campanas cmp ON cmp.campana_id = pub.campana_id
      ORDER BY pub.fecha DESC NULLS LAST, pub.post_id ASC
    `);
    return rows;
  },
};

module.exports = Publicacion;
