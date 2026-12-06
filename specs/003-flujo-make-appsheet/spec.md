# Feature Specification: Spec 003 — Flujo Make + AppSheet

**Feature Branch**: `003-flujo-make-appsheet`
**Created**: 2026-12-06
**Status**: Approved
**Trazabilidad**: `insumo-02` (secciones 2 y 3), `insumo-03` (Control 4 y 8, regla de seguimiento), `insumo-05`

## User Scenarios & Testing

### User Story 1 - Webhook de Entrada desde AppSheet / Make para Cotizaciones (Priority: P1)

Como integración externa (AppSheet o Make), quiero enviar eventos de nueva solicitud de cotización al backend Express mediante webhook autenticado e idempotente, para que el backend valide completitud, evalúe existencias y devuelva la clasificación de ruta (`RAMA_A_AUTOMATICA` o `RAMA_B_BANDEJA_ASESOR`) con los datos exactos del expediente.

**Independent Test**: Enviar `POST /api/webhooks/appsheet/cotizaciones` con header de autenticación válido y `X-Idempotency-Key` → primera llamada crea la cotización y retorna la rama; segunda llamada con la misma `X-Idempotency-Key` retorna el mismo resultado marcado como `idempotent_replay: true` sin duplicar registros.

**Acceptance Scenarios**:

1. **Given** un payload válido de AppSheet con `X-Webhook-Token` válido y `X-Idempotency-Key`, **When** llega al endpoint webhook, **Then** se registra en `webhook_eventos`, se crea la cotización en PostgreSQL y se responde la rama (`RAMA_A_AUTOMATICA` o `RAMA_B_BANDEJA_ASESOR`).
2. **Given** un payload repetido con la misma `X-Idempotency-Key`, **When** se vuelve a enviar, **Then** no se duplica la cotización ni se descuenta stock nuevamente.
3. **Given** un webhook sin token válido, **When** intenta invocar el endpoint, **Then** responde HTTP `401 Unauthorized`.

---

### User Story 2 - Recepción de Clasificación y Borrador de Gemini desde Make (Priority: P1)

Como escenario de Make que invocó a Gemini para una cotización en Rama B (sin existencias), quiero enviar el resultado (`urgencia` y `borrador_ia`) al backend Express (`POST /api/webhooks/make/gemini-borrador`), garantizando que la IA **nunca** pueda fijar `precio_cotizado`, aprobar descuentos ni cerrar la cotización.

**Acceptance Scenarios**:

1. **Given** una cotización en estado `En bandeja` y un payload de Make con `urgencia` y `borrador_ia`, **When** se envía al endpoint, **Then** se guardan `urgencia` y `borrador_ia` y se registra auditoría.
2. **Given** un payload de Make/Gemini que intenta incluir `precio_cotizado`, `descuento_aplicado` o `estado: 'Ganada'`, **When** se procesa en Express, **Then** el backend rechaza o ignora esos campos prohibidos (HTTP `422` si intenta forzar precio/cierre) cumpliendo Control 8 de `insumo-03`.

---

### User Story 3 - Orquestación de Seguimiento Automático y Límite de Mensajes (Priority: P2)

Como escenario programado de Make (cada 15 minutos, o 2 minutos en modo jurado), quiero consultar los candidatos a seguimiento (`GET /api/integraciones/seguimiento/pendientes`) y reportar envíos/bajas (`POST /api/webhooks/make/seguimiento-resultado`), respetando autorización explícita (`autoriza_seguimiento = true`), opción de baja (`baja = false`) y límite estricto de **máximo 2 mensajes**.

**Acceptance Scenarios**:

1. **Given** una cotización con `autoriza_seguimiento = false` o `baja = true` o `mensajes_enviados >= 2`, **When** Make consulta candidatos o intenta registrar un envío, **Then** el cliente queda excluido y cualquier intento de envío adicional es rechazado (`409`).

---

### User Story 4 - Blueprints de Make, Contratos JSON y Guía de Configuración Manual (Priority: P2)

Como integrador del proyecto, quiero disponer en el repositorio de contratos JSON Schema, blueprints importables/plantillas de Make, especificación de tablas/acciones de AppSheet y guía paso a paso de configuración manual sin credenciales ni IDs inventados.

## Requirements

### Functional Requirements

- **FR-001**: Endpoints REST autenticados por token (`X-Webhook-Token`) en Express para AppSheet y Make (`/api/webhooks/appsheet/cotizaciones`, `/api/webhooks/make/gemini-borrador`, `/api/webhooks/make/seguimiento-resultado`, `/api/integraciones/seguimiento/pendientes`, `/api/integraciones/base-conocimiento`).
- **FR-002**: Idempotencia obligatoria mediante tabla `webhook_eventos` y cabecera `X-Idempotency-Key` (o `event_id`).
- **FR-003**: Validación estricta de esquemas de entrada y salida y bloqueo explícito de cualquier intento de que Make/Gemini fije precios o cierre ventas.
- **FR-004**: Control de seguimiento automático: solo `autoriza_seguimiento = true`, `baja = false` y `mensajes_enviados < 2`, con endpoint público/tokenizado de baja (`POST /api/integraciones/seguimiento/baja`).
- **FR-005**: Contratos JSON, blueprints de escenarios Make (flujo cotización Rama A/B + flujo seguimiento) y guía de configuración AppSheet + Make en `integrations/` y `Docs/Guides/`.

### Key Entities

- `webhook_eventos`, `seguimiento`, `base_conocimiento`, `cotizaciones`.

## Success Criteria

- **SC-001**: Pruebas automatizadas de integración verifican autenticación de webhooks, idempotencia ante duplicados, bloqueo de fijación de precios por Gemini y límite de 2 mensajes de seguimiento.
- **SC-002**: Todos los archivos de blueprints y contratos son JSON válidos y no contienen secretos ni IDs ficticios de cuentas reales.
