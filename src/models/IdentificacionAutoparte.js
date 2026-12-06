const { getPool } = require('../config/database');

const IdentificacionAutoparte = {
  async create(data, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `INSERT INTO identificaciones_autopartes (
        usuario_correo, rol, imagen_nombre_original, estado_identificacion,
        resultado_ia, coincidencias
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        data.usuario_correo,
        data.rol,
        data.imagen_nombre_original || null,
        data.estado_identificacion,
        JSON.stringify(data.resultado_ia),
        JSON.stringify(data.coincidencias || []),
      ]
    );
    return rows[0];
  },

  async findById(id, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query('SELECT * FROM identificaciones_autopartes WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async updateConfirmation(id, { sku_confirmado, confirmacion_usuario, confirmada_por }, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `UPDATE identificaciones_autopartes
       SET sku_confirmado = $1,
           confirmacion_usuario = $2,
           confirmada_por = $3,
           confirmada_en = NOW()
       WHERE id = $4
       RETURNING *`,
      [sku_confirmado || null, confirmacion_usuario, confirmada_por, id]
    );
    return rows[0] || null;
  },

  async listByUser({ usuarioCorreo, rol, limit = 20 }, dbClient = null) {
    const client = dbClient || getPool();
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
    if (rol === 'gerencia' || rol === 'asesor') {
      const { rows } = await client.query(
        'SELECT * FROM identificaciones_autopartes ORDER BY creado_en DESC, id DESC LIMIT $1',
        [safeLimit]
      );
      return rows;
    }
    const { rows } = await client.query(
      'SELECT * FROM identificaciones_autopartes WHERE LOWER(usuario_correo) = LOWER($1) ORDER BY creado_en DESC, id DESC LIMIT $2',
      [usuarioCorreo, safeLimit]
    );
    return rows;
  },
};

module.exports = IdentificacionAutoparte;
