const { getPool } = require('../config/database');

const Politica = {
  async getAllPolicies(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      'SELECT clave, valor, descripcion, actualizado_por, actualizado_en FROM configuracion_negocio ORDER BY clave'
    );
    return rows;
  },

  async getPolicyByKey(clave, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      'SELECT clave, valor FROM configuracion_negocio WHERE clave = $1',
      [clave]
    );
    return rows[0] || null;
  },

  async updatePolicyValue(clave, valor, updatedBy, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `UPDATE configuracion_negocio
       SET valor = $1, actualizado_por = $2, actualizado_en = NOW()
       WHERE clave = $3
       RETURNING clave, valor, descripcion, actualizado_por, actualizado_en`,
      [String(valor), updatedBy, clave]
    );
    return rows[0] || null;
  },

  async getAllDiscounts(dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      'SELECT tipo_cliente, porcentaje_descuento, activo, actualizado_por, actualizado_en FROM descuentos_tipo_cliente ORDER BY tipo_cliente'
    );
    return rows;
  },

  async getActiveDiscountByClientType(tipoCliente, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `SELECT porcentaje_descuento
       FROM descuentos_tipo_cliente
       WHERE LOWER(tipo_cliente) = LOWER($1) AND activo = TRUE`,
      [tipoCliente]
    );
    return rows.length > 0 ? Number(rows[0].porcentaje_descuento) : 0;
  },

  async findDiscountByClientType(tipoCliente, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      'SELECT tipo_cliente, porcentaje_descuento, activo FROM descuentos_tipo_cliente WHERE tipo_cliente = $1',
      [tipoCliente]
    );
    return rows[0] || null;
  },

  async upsertDiscount(tipoCliente, porcentajeDescuento, activo, updatedBy, dbClient = null) {
    const client = dbClient || getPool();
    const { rows } = await client.query(
      `INSERT INTO descuentos_tipo_cliente (tipo_cliente, porcentaje_descuento, activo, actualizado_por, actualizado_en)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (tipo_cliente)
       DO UPDATE SET porcentaje_descuento = EXCLUDED.porcentaje_descuento,
                     activo = EXCLUDED.activo,
                     actualizado_por = EXCLUDED.actualizado_por,
                     actualizado_en = NOW()
       RETURNING tipo_cliente, porcentaje_descuento, activo, actualizado_por, actualizado_en`,
      [tipoCliente, porcentajeDescuento, activo, updatedBy]
    );
    return rows[0];
  },
};

module.exports = Politica;
