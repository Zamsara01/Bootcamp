const { getPool } = require('../config/database');

const Usuario = {
  async findByEmail(correo, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      'SELECT id, correo, nombre, password_hash, rol, activo FROM usuarios WHERE LOWER(correo) = LOWER($1)',
      [String(correo).trim()]
    );
    return rows[0] || null;
  },
};

module.exports = Usuario;
