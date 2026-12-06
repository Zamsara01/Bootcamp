const { withTransaction } = require('../config/database');
const WebhookEvento = require('../models/WebhookEvento');
const Cotizacion = require('../models/Cotizacion');
const Seguimiento = require('../models/Seguimiento');
const BaseConocimiento = require('../models/BaseConocimiento');
const { AppError } = require('../utils/errors');
const { createQuote } = require('./cotizacionService');
const { recordAudit } = require('./auditService');

async function executeIdempotent({ idempotencyKey, origen, endpoint, payload }, handler) {
  if (!idempotencyKey || !String(idempotencyKey).trim()) {
    throw new AppError(400, 'Cabecera X-Idempotency-Key es obligatoria', 'MISSING_IDEMPOTENCY_KEY');
  }

  const key = `${endpoint}:${String(idempotencyKey).trim()}`;
  const existing = await WebhookEvento.findByKey(key);
  if (existing) {
    return {
      ...existing.respuesta,
      idempotent_replay: true,
    };
  }

  const result = await handler();

  await WebhookEvento.insertIfNotExists({
    idempotencyKey: key,
    origen,
    endpoint,
    payload,
    respuesta: result,
  });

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
      return { ruta, cotizacion };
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
    throw new AppError(400, 'id_cotizacion, urgencia y borrador_ia son obligatorios', 'INVALID_GEMINI_PAYLOAD');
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
      const updated = await Cotizacion.updateAiDraft(payload.id_cotizacion, {
        urgencia: payload.urgencia,
        borrador_ia: String(payload.borrador_ia).trim(),
      });

      if (!updated) {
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
        datosNuevos: { urgencia: payload.urgencia, borrador_ia: updated.borrador_ia },
      });

      return { cotizacion: updated };
    }
  );
}

async function listPendingFollowups() {
  const rows = await Seguimiento.findPendingCandidates();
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
    async () =>
      withTransaction(async (client) => {
        const seg = await Seguimiento.findByIdForUpdate(payload.id_cotizacion, client);
        if (!seg) {
          throw new AppError(404, 'Registro de seguimiento no encontrado', 'FOLLOWUP_NOT_FOUND');
        }
        if (!seg.autoriza_seguimiento) {
          throw new AppError(409, 'El cliente no autorizó el seguimiento', 'FOLLOWUP_NOT_AUTHORIZED');
        }
        if (seg.baja) {
          throw new AppError(409, 'El cliente solicitó baja de seguimiento', 'FOLLOWUP_OPTED_OUT');
        }
        if (seg.mensajes_enviados >= 2) {
          throw new AppError(409, 'Límite máximo de 2 mensajes de seguimiento alcanzado', 'FOLLOWUP_LIMIT_REACHED');
        }

        const updated = await Seguimiento.incrementSent(
          payload.id_cotizacion,
          String(payload.tipo_mensaje),
          client
        );

        await recordAudit(
          {
            usuarioCorreo: 'make-seguimiento@integracion.local',
            rol: 'integracion',
            entidad: 'seguimiento',
            entidadId: payload.id_cotizacion,
            accion: 'FOLLOWUP_SENT',
            datosNuevos: updated,
          },
          client
        );

        return { seguimiento: updated };
      })
  );
}

async function optOutFollowup(idCotizacion) {
  if (!idCotizacion) {
    throw new AppError(400, 'id_cotizacion es obligatorio', 'MISSING_QUOTE_ID');
  }
  const updated = await Seguimiento.setOptOut(idCotizacion);
  if (!updated) {
    throw new AppError(404, 'Registro de seguimiento no encontrado', 'FOLLOWUP_NOT_FOUND');
  }
  return updated;
}

async function getKnowledgeBase() {
  return BaseConocimiento.findAllActive();
}

module.exports = {
  processAppSheetQuote,
  processGeminiDraft,
  listPendingFollowups,
  recordFollowupResult,
  optOutFollowup,
  getKnowledgeBase,
};
