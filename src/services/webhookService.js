const { getPool } = require('../db/pool');
const { AppError } = require('../utils/errors');
const { createQuote } = require('./cotizacionService');
const { recordAudit } = require('./auditService');

async function executeIdempotent({ idempotencyKey, origen, endpoint, payload }, handler) {
  if (!idempotencyKey || !String(idempotencyKey).trim()) {
    throw new AppError(400, 'Cabecera X-Idempotency-Key es obligatoria', 'MISSING_IDEMPOTENCY_KEY');
  }

  const key = `${endpoint}:${String(idempotencyKey).trim()}`;
  const pool = getPool();

  const existing = await pool.query(
    'SELECT respuesta FROM webhook_eventos WHERE idempotency_key = $1',
    [key]
  );
  if (existing.rows.length > 0) {
    return {
      ...existing.rows[0].respuesta,
      idempotent_replay: true,
    };
  }

  const result = await handler();

  await pool.query(
    `INSERT INTO webhook_eventos (idempotency_key, origen, endpoint, payload, respuesta, estado)
     VALUES ($1, $2, $3, $4, $5, 'procesado')
     ON CONFLICT (idempotency_key) DO NOTHING`,
    [key, origen, endpoint, JSON.stringify(payload || {}), JSON.stringify(result)]
  );

  return {
    ...result,
    idempotent_replay: false,
  };
}

async function processAppSheetQuote(payload, idempotencyKey) {
  return executeIdempotent(
    {
      idempotencyKey,
      origen: 'appsheet',
      endpoint: 'appsheet_cotizacion',
      payload,
    },
    async () => {
      const actor = {
        correo: payload.actor_correo || 'integracion-appsheet@carsystem.local',
        rol: 'asesor',
      };
      const cotizacion = await createQuote(payload, actor);
      const ruta = cotizacion.tiene_existencias ? 'RAMA_A_AUTOMATICA' : 'RAMA_B_BANDEJA_ASESOR';
      return {
        ruta,
        cotizacion,
      };
    }
  );
}

async function processGeminiDraft(payload, idempotencyKey) {
  // Control 8 (insumo-03): Gemini NUNCA fija precio, aprueba descuento ni cierra venta
  const forbiddenFields = ['precio_cotizado', 'precio_cop', 'descuento_aplicado', 'estado', 'motivo_cierre'];
  const attemptedForbidden = forbiddenFields.filter(
    (f) => payload[f] !== undefined && payload[f] !== null && payload[f] !== ''
  );
  if (attemptedForbidden.length > 0) {
    throw new AppError(
      422,
      `Violación de política Control 8: Gemini no puede enviar ni modificar: ${attemptedForbidden.join(', ')}`,
      'AI_POLICY_VIOLATION',
      { forbidden_fields: attemptedForbidden }
    );
  }

  if (!payload.id_cotizacion || !payload.urgencia || !payload.borrador_ia) {
    throw new AppError(
      400,
      'id_cotizacion, urgencia y borrador_ia son obligatorios',
      'INVALID_GEMINI_PAYLOAD'
    );
  }

  if (!['Alta', 'Media', 'Baja'].includes(payload.urgencia)) {
    throw new AppError(400, "urgencia debe ser 'Alta', 'Media' o 'Baja'", 'INVALID_URGENCY');
  }

  return executeIdempotent(
    {
      idempotencyKey,
      origen: 'make-gemini',
      endpoint: 'make_gemini_borrador',
      payload,
    },
    async () => {
      const pool = getPool();
      const { rows } = await pool.query(
        `UPDATE cotizaciones
         SET urgencia = $1,
             borrador_ia = $2,
             modificado_por = 'make-gemini',
             modificado_en = NOW()
         WHERE id_cotizacion = $3
           AND estado = 'En bandeja'
         RETURNING id_cotizacion, estado, urgencia, borrador_ia`,
        [payload.urgencia, String(payload.borrador_ia).trim(), payload.id_cotizacion]
      );

      if (rows.length === 0) {
        throw new AppError(
          404,
          `Cotización '${payload.id_cotizacion}' no encontrada o no está 'En bandeja'`,
          'QUOTE_NOT_IN_INBOX'
        );
      }

      await recordAudit({
        usuarioCorreo: 'make-gemini@integracion.local',
        rol: 'integracion',
        entidad: 'cotizaciones',
        entidadId: payload.id_cotizacion,
        accion: 'AI_DRAFT_ENRICHMENT',
        datosNuevos: { urgencia: payload.urgencia, borrador_ia: rows[0].borrador_ia },
      });

      return { cotizacion: rows[0] };
    }
  );
}

async function listPendingFollowups() {
  const pool = getPool();
  const { rows } = await pool.query(`
    SELECT
      s.id_cotizacion,
      s.mensajes_enviados,
      s.ultimo_envio,
      c.cliente_nombre,
      c.cliente_correo,
      c.sku,
      c.estado,
      c.motivo_cierre,
      c.fecha_solicitud,
      c.hora_respuesta,
      CASE
        WHEN c.estado = 'Ganada' AND s.mensajes_enviados = 0 THEN 'encuesta'
        WHEN c.estado = 'Perdida' AND LOWER(COALESCE(c.motivo_cierre, '')) LIKE '%precio%' AND s.mensajes_enviados < 2 THEN 'oferta'
        WHEN c.estado = 'Respondida' AND c.hora_respuesta < NOW() - INTERVAL '24 hours' AND s.mensajes_enviados < 2 THEN 'recordatorio'
        ELSE NULL
      END AS tipo_seguimiento
    FROM seguimiento s
    JOIN cotizaciones c ON c.id_cotizacion = s.id_cotizacion
    WHERE s.autoriza_seguimiento = TRUE
      AND s.baja = FALSE
      AND s.mensajes_enviados < 2
  `);

  return rows.filter((r) => r.tipo_seguimiento !== null);
}

async function recordFollowupResult(payload, idempotencyKey) {
  if (!payload.id_cotizacion || !payload.tipo_mensaje) {
    throw new AppError(400, 'id_cotizacion y tipo_mensaje son obligatorios', 'INVALID_FOLLOWUP_PAYLOAD');
  }

  return executeIdempotent(
    {
      idempotencyKey,
      origen: 'make-seguimiento',
      endpoint: 'make_seguimiento_resultado',
      payload,
    },
    async () => {
      const pool = getPool();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          'SELECT * FROM seguimiento WHERE id_cotizacion = $1 FOR UPDATE',
          [payload.id_cotizacion]
        );
        if (rows.length === 0) {
          throw new AppError(404, 'Registro de seguimiento no encontrado', 'FOLLOWUP_NOT_FOUND');
        }
        const seg = rows[0];
        if (!seg.autoriza_seguimiento) {
          throw new AppError(409, 'El cliente no autorizó el seguimiento', 'FOLLOWUP_NOT_AUTHORIZED');
        }
        if (seg.baja) {
          throw new AppError(409, 'El cliente solicitó baja de seguimiento', 'FOLLOWUP_OPTED_OUT');
        }
        if (seg.mensajes_enviados >= 2) {
          throw new AppError(409, 'Límite máximo de 2 mensajes de seguimiento alcanzado', 'FOLLOWUP_LIMIT_REACHED');
        }

        const updated = await client.query(
          `UPDATE seguimiento
           SET mensajes_enviados = mensajes_enviados + 1,
               ultimo_envio = NOW(),
               tipo_ultimo_mensaje = $1,
               actualizado_en = NOW()
           WHERE id_cotizacion = $2
           RETURNING *`,
          [String(payload.tipo_mensaje), payload.id_cotizacion]
        );

        await recordAudit(
          {
            usuarioCorreo: 'make-seguimiento@integracion.local',
            rol: 'integracion',
            entidad: 'seguimiento',
            entidadId: payload.id_cotizacion,
            accion: 'FOLLOWUP_SENT',
            datosNuevos: updated.rows[0],
          },
          client
        );

        await client.query('COMMIT');
        return { seguimiento: updated.rows[0] };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
  );
}

async function optOutFollowup(idCotizacion) {
  if (!idCotizacion) {
    throw new AppError(400, 'id_cotizacion es obligatorio', 'MISSING_QUOTE_ID');
  }
  const pool = getPool();
  const { rows } = await pool.query(
    `UPDATE seguimiento
     SET baja = TRUE, actualizado_en = NOW()
     WHERE id_cotizacion = $1
     RETURNING *`,
    [idCotizacion]
  );
  if (rows.length === 0) {
    throw new AppError(404, 'Registro de seguimiento no encontrado', 'FOLLOWUP_NOT_FOUND');
  }
  return rows[0];
}

async function getKnowledgeBase() {
  const pool = getPool();
  const { rows } = await pool.query(
    'SELECT id, categoria, pregunta, respuesta FROM base_conocimiento WHERE activo = TRUE ORDER BY id ASC'
  );
  return rows;
}

module.exports = {
  processAppSheetQuote,
  processGeminiDraft,
  listPendingFollowups,
  recordFollowupResult,
  optOutFollowup,
  getKnowledgeBase,
};
