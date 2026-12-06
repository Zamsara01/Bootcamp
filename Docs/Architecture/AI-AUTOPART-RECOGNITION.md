# Identificación Visual de Autopartes con IA — CarSystem 360

## 1. Arquitectura del Módulo (MVC Desacoplado)

- **Middleware (`src/middlewares/uploadImage.js`):** `parseMemoryImage` valida `multipart/form-data`, extensión (`JPG`, `JPEG`, `PNG`, `WEBP`), MIME, *magic bytes* y límite de `2 MB` manteniendo la imagen exclusivamente en memoria (sin exposición pública).
- **Proveedor Multimodal (`src/services/ai/visionProvider.js`):** Desacoplado mediante `analyzeAutopartImage` / `setVisionProvider`. Por defecto invoca la API REST de **Google Gemini** (`gemini-3.5-flash-lite` configurable vía `GEMINI_MODEL`, validado en análisis multimodal real; `gemini-2.5-flash` fue retirado para nuevos usuarios devolviendo HTTP 404 y `gemini-3.8-flash` presentó saturación `503` temporal) usando `GEMINI_API_KEY` desde entorno o Secret Manager.
- **Motor de Benchmark (`src/services/autopartBenchmarkService.js`):** Compara los atributos extraídos (referencia visible, fabricante, categoría, rasgos físicos y compatibilidad) contra el catálogo real en PostgreSQL (`productos` + `inventario` + `imagen_url`), ordenando hasta 5 coincidencias.
- **Evaluador (`src/services/benchmarkEvaluator.js`):** Calcula Top-1 Accuracy, Top-5 Accuracy, Precision, Recall, F1-score y matriz de confusión por categoría.
- **Modelo (`src/models/IdentificacionAutoparte.js`):** Persiste resultados y confirmaciones/rechazos de usuario en `identificaciones_autopartes` ([003_identificacion_autopartes.sql](file:///opt/lampp/htdocs/bootcamp/src/db/migrations/003_identificacion_autopartes.sql)).
- **Controlador y Rutas:** [iaAutopartes.controller.js](file:///opt/lampp/htdocs/bootcamp/src/controllers/iaAutopartes.controller.js) y [iaAutopartes.routes.js](file:///opt/lampp/htdocs/bootcamp/src/routes/iaAutopartes.routes.js).
- **Vista (`public/js/modules.js`):** Apartado **Identificación IA** (`/identificacion-ia`).

## 2. Funcionamiento del Benchmark y Origen de Datos

- **Fuente de referencia:** Exclusivamente los 12 SKUs reales cargados desde `data/raw/productos.csv` e `inventario.csv` en PostgreSQL (y sus fotografías en `/uploads/productos/` cuando el gerente las carga).
- **Decisión sobre `pgvector`:** No se incorporó `pgvector` en esta fase para evitar infraestructura innecesaria con un catálogo de 12 SKUs; el servicio `autopartBenchmarkService.js` está desacoplado para permitir añadir embeddings vectoriales cuando el catálogo escale.
- **Advertencia sobre similitud:** El campo `similitud_estimada` (0–100) es un índice heurístico de coincidencia de atributos y referencia; **no representa una probabilidad estadística de certeza**.

## 3. Endpoints

| Método | Ruta | Auth | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ia/autopartes/analizar` | JWT | Analiza imagen en memoria y retorna resultado IA + coincidencias del catálogo. |
| `POST` | `/api/ia/autopartes/:id/confirmar` | JWT | Confirma (`sku_confirmado`) o rechaza una identificación, registrando auditoría. |
| `GET` | `/api/ia/autopartes/historial` | JWT | Lista identificaciones del usuario (o todas para `asesor`/`gerencia`). |

## 4. Restricciones Comerciales y Seguridad

- La IA **no** fija precios, **no** aprueba descuentos, **no** modifica inventario, **no** crea productos ni **cierra** ventas.
- No se envían costos, márgenes ni datos personales de clientes al proveedor Gemini.

## 5. Limitaciones Conocidas

- El entorno actual no cuenta con un dataset externo de fotografías reales etiquetadas de campo ni con `GEMINI_API_KEY` configurada; las pruebas unitarias validan el motor de comparación y cálculo de métricas con observaciones estructuradas de prueba, y las pruebas de integración requieren levantar PostgreSQL + configurar `GEMINI_API_KEY` para pruebas en vivo con Gemini.

## 6. Configuración

1. Definir `GEMINI_API_KEY` en `.env` (local) o Secret Manager (GCP).
2. Opcional: ajustar `GEMINI_MODEL` (por defecto `gemini-2.5-flash`).
