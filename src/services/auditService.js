const { getPool } = require('../db/pool');

async function recordAudit(
  {
    usuarioCorreo,
    rol,
    entidad,
    entidadId,
    accion,
    datosAnteriores = null,
    datosNuevos = null,
  },
  dbClient = null
) {
  const client = dbClient || getPool();
  await client.query(
    `INSERT INTO auditoria_cambios
      (usuario_correo, rol, entidad, entidad_id, accion, datos_anteriores, datos_nuevos)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      usuarioCorreo || 'sistema',
      rol || 'sistema',
      entidad,
      String(entidadId),
      accion,
      datosAnteriores ? JSON.stringify(datosAnteriores) : null,
      datosNuevos ? JSON.stringify(datosNuevos) : null,
    ]
  );
}

async function listAuditLogs({ entidad, limit = 50 } = {}) {
  const pool = getPool();
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  if (entidad) {
    const { rows } = await pool.query(
      `SELECT id, usuario_correo, rol, entidad, entidad_id, accion, datos_anteriores, datos_nuevos, creado_en
       FROM auditoria_cambios
       WHERE entidad = $1
       ORDER BY creado_en DESC, id DESC
       LIMIT $2`,
      [entidad, safeLimit]
    );
    return rows;
  }
  const { rows } = await pool.query(
    `SELECT id, usuario_correo, rol, entidad, entidad_id, accion, datos_anteriores, datos_nuevos, creado_en
     FROM auditoria_cambios
     ORDER BY creado_en DESC, id DESC
     LIMIT $1`,
    [safeLimit]
  );
  return rows;
}

module.exports = { recordAudit, listAuditLogs };
