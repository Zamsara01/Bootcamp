const { env } = require('../../config/env');
const { AppError } = require('../../utils/errors');

const AUTOPART_PROMPT = `Eres un experto técnico en identificación de autopartes automotrices.
Analiza ÚNICAMENTE la fotografía proporcionada y responde en formato JSON estricto con esta estructura:
{
  "nombre_pieza": "string o null",
  "categoria_automotriz": "Frenos | Suspensión | Filtración | Eléctrico | Motor | Transmisión | Carrocería | Otro | null",
  "tipo_componente": "string o null",
  "fabricante_visible": "string o null (solo si es legible en la pieza o empaque)",
  "referencia_visible": "string o null (solo si hay un código/número de parte legible)",
  "caracteristicas_fisicas": ["lista de rasgos visuales observados"],
  "material_aparente": "string o null",
  "funcion_vehiculo": "string o null",
  "vehiculos_compatibles": ["solo si hay evidencia clara, si no array vacío"],
  "caracteristicas_diferenciadoras": ["rasgos que la distinguen de piezas similares"],
  "estado_identificacion": "confirmada | coincidencia_probable | incierta | no_reconocida",
  "confianza_cualitativa": "alta | media | baja",
  "notas": "observaciones de visibilidad, ángulo o iluminación"
}
REGLAS ESTRICTAS:
- NO inventes referencias, fabricantes ni compatibilidades si no son visibles o claramente deducibles.
- Si la imagen no corresponde a una autoparte o es ilegible, usa estado_identificacion: "no_reconocida".
- NO incluyas precios, descuentos ni recomendaciones comerciales.`;

function normalizeModelName(rawModel) {
  return String(rawModel || 'gemini-3.8-flash')
    .trim()
    .replace(/^models\//, '');
}

function mapGeminiHttpError(status, errBody, model) {
  const googleMessage = errBody?.error?.message || 'Sin detalle del proveedor';
  const googleStatus = errBody?.error?.status || 'UNKNOWN';

  // Log estructurado sin exponer API key, query strings ni encabezados sensibles
  console.error(
    JSON.stringify({
      level: 'error',
      provider: 'gemini',
      model,
      httpStatus: status,
      googleStatus,
      googleMessage,
      timestamp: new Date().toISOString(),
    })
  );

  const lowerMsg = googleMessage.toLowerCase();
  if (status === 400 && lowerMsg.includes('api key')) {
    return new AppError(400, 'La clave de API de Gemini configurada es inválida.', 'AI_INVALID_API_KEY', {
      provider_status: status,
      google_status: googleStatus,
    });
  }
  if (status === 401 || status === 403) {
    return new AppError(status, 'Acceso denegado por el proveedor Gemini (verifica la API key o permisos).', 'AI_AUTH_ERROR', {
      provider_status: status,
      google_status: googleStatus,
    });
  }
  if (status === 404) {
    return new AppError(
      404,
      `El modelo '${model}' no está disponible o el endpoint de Gemini no fue encontrado.`,
      'AI_MODEL_NOT_FOUND',
      { provider_status: 404, google_status: googleStatus, model }
    );
  }
  if (status === 429) {
    return new AppError(429, 'Se excedió la cuota o límite de peticiones de Gemini. Intenta más tarde.', 'AI_QUOTA_EXCEEDED', {
      provider_status: 429,
      google_status: googleStatus,
    });
  }
  if (status >= 500) {
    return new AppError(
      status,
      'El servicio de visión IA (Gemini) no está disponible temporalmente.',
      'AI_PROVIDER_UNAVAILABLE',
      { provider_status: status, google_status: googleStatus }
    );
  }

  return new AppError(status, `Error del proveedor de visión IA (HTTP ${status}).`, 'AI_PROVIDER_ERROR', {
    provider_status: status,
    google_status: googleStatus,
  });
}

async function analyzeWithGemini({ buffer, mimeType, textPrompt = null }, fetchImpl = fetch) {
  if (!env.geminiApiKey) {
    throw new AppError(
      503,
      'Proveedor de visión IA (GEMINI_API_KEY) no configurado en el servidor',
      'AI_PROVIDER_NOT_CONFIGURED'
    );
  }

  const model = normalizeModelName(env.geminiModel);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const parts = [{ text: textPrompt || AUTOPART_PROMPT }];
  if (buffer && mimeType) {
    parts.push({
      inline_data: {
        mime_type: mimeType,
        data: buffer.toString('base64'),
      },
    });
  }

  const payload = {
    contents: [{ parts }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  };

  let res;
  try {
    res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AppError(503, 'No fue posible conectar con el proveedor de visión IA', 'AI_PROVIDER_UNREACHABLE');
  }

  if (!res.ok) {
    let errBody = null;
    try {
      errBody = await res.json();
    } catch {
      errBody = null;
    }
    throw mapGeminiHttpError(res.status, errBody, model);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new AppError(502, 'Respuesta vacía del proveedor de visión IA', 'AI_EMPTY_RESPONSE');
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new AppError(502, 'Respuesta no estructurada del proveedor de visión IA', 'AI_INVALID_JSON');
  }
}

let activeProvider = analyzeWithGemini;

function setVisionProvider(fn) {
  activeProvider = fn || analyzeWithGemini;
}

async function analyzeAutopartImage(imageInput) {
  return activeProvider(imageInput);
}

module.exports = {
  analyzeAutopartImage,
  analyzeWithGemini,
  setVisionProvider,
  normalizeModelName,
  mapGeminiHttpError,
};
