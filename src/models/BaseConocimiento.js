const { getPool } = require('../config/database');

const BaseConocimiento = {
  async findAllActive(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      'SELECT id, categoria, pregunta, respuesta FROM base_conocimiento WHERE activo = TRUE ORDER BY id ASC'
    );
    return rows;
  },

  async create({ categoria, pregunta, respuesta }, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `INSERT INTO base_conocimiento (categoria, pregunta, respuesta, activo)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id, categoria, pregunta, respuesta`,
      [categoria, pregunta, respuesta]
    );
    return rows[0];
  },
};

module.exports = BaseConocimiento;
