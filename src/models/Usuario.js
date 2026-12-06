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

  async create({ correo, nombre, passwordHash, rol = 'cliente' }, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `INSERT INTO usuarios (correo, nombre, password_hash, rol, activo)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, correo, nombre, rol, activo, creado_en`,
      [String(correo).trim().toLowerCase(), String(nombre).trim(), passwordHash, rol]
    );
    return rows[0];
  },
};

module.exports = Usuario;
