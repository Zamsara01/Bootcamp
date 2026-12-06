const { getPool } = require('../config/database');

const BaseConocimiento = {
  async findAllActive(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      'SELECT id, categoria, pregunta, respuesta FROM base_conocimiento WHERE activo = TRUE ORDER BY id ASC'
    );
    return rows;
  },
};

module.exports = BaseConocimiento;
