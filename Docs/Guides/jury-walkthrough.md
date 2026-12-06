# Guía de Evaluación para el Jurado y Nota de IA — CarSystem 360

## 1. Recorrido Paso a Paso (6 Etapas)

1. **Inicio de sesión por rol:** Ingresa en `/login` con `cliente@carsystem.test` (clave `Carsystem2026!`).
2. **Catálogo y Búsqueda Híbrida (`/catalogo`):**
   - Prueba búsqueda exacta (`FR-101`), referencia incompleta (`D1729`), error ortográfico (`amortigudor`), sinónimo (`balatas`) y función (`pieza que enfria el motor`).
   - Verifica las 12 referencias reales, stock físico y badges (`Exacta`, `Parcial`, `Relacionado`).
3. **Solicitud con Ley 1581 (`/cotizaciones` → `+ Nueva Cotización`):**
   - Selecciona un SKU **con existencias** (ej. `FR-101`), tipo de cliente, canal y marca el consentimiento obligatorio de Ley 1581 (observa que la autorización de seguimiento inicia desmarcada).
   - **Rama A automática:** Verifica que la cotización se responde en segundos con precio oficial, vigencia de 15 días y registro de `hora_respuesta`.
4. **Rama B sin existencias y Bandeja del Asesor:**
   - Solicita una cotización con cantidad mayor al stock físico o SKU sin stock; queda en `En bandeja` para clasificación/borrador IA (sin fijar precio).
   - Cambia a `asesor@carsystem.test`, abre la cotización en bandeja, confirma precio/respuesta y realiza el **Cierre** (`Ganada` o `Perdida` con motivo obligatorio). Si es `Ganada`, verifica el descuento transaccional de `stock_fisico`.
5. **Tablero e Indicadores (`/dashboard`):**
   - Verifica línea base histórica vs operación actual (mediana de respuesta, respuestas automáticas, tasa de cierre, canal 100%, recuperación por seguimiento, conversión por segmento, embudo y ROAS por campaña).
   - Inicia sesión como `gerencia@carsystem.test` para verificar la visibilidad exclusiva de **Cartera por Segmento** (con próxima recompra), costos/márgenes, edición de políticas en `/configuracion` y auditoría de cambios.
6. **Relacionamiento (`/campanas`, `/seguimiento`, `/base-conocimiento`):**
   - Revisa decisiones de ROAS y enlaces UTM en `/campanas`, control de máximo 2 mensajes y baja (opt-out) en `/seguimiento`, y las 10 preguntas oficiales en `/base-conocimiento`.

## 2. Verificación de los 8 Controles de Seguridad

1. **Acceso por usuarios de prueba/invitados:** Middleware JWT (`authenticate`) en todas las rutas `/api/*`.
2. **Solo gerencia cambia precios y cliente no ve costo:** `requireRole('gerencia')` + `sanitizeProductByRole` ocultando `costo_promedio_cop` y `margen_bruto`.
3. **Campos y Ley 1581 obligatorios:** Validación en `cotizacionService.js` (`400`/`422`).
4. **Clave de Gemini fuera de la interfaz:** Vive únicamente en variables de entorno del servidor / conexión de Make (`env.geminiApiKey`).
5. **Solo datos del caso:** Semilla cargada desde `data/raw/*.csv` con correos `@carsystem.test`.
6. **Usuario y hora de cada cambio:** Tabla `auditoria_cambios` visible en `/configuracion`.
7. **Historial de versiones:** Registro inmutable en `auditoria_cambios` (datos anteriores y nuevos en JSONB) + control de versiones Git.
8. **IA clasifica y redacta; asesor confirma:** Control 8 forzado en `webhookService.js` (`assertNoPriceOrCloseMutation`), rechazando cualquier intento de fijar precio o cerrar venta desde webhooks/IA.

## 3. Nota de IA (3 Ejemplos Declarados y 3 Pruebas de Manipulación)

### Uso declarado de IA
- **Dónde se usa:** Clasificación de urgencia y borrador de respuesta desde `base_conocimiento` en Rama B (Make + Gemini) y reconocimiento visual de autopartes en `/identificacion-ia` (`visionProvider.js` + `autopartBenchmarkService.js`).
- **3 ejemplos declarados y corregidos:**
  1. *Búsqueda funcional:* Inicialmente `"pieza que enfria el motor"` clasificaba `RE-502` (Termostato) como coincidencia parcial por contener la palabra `"motor"` en compatibilidad; se corrigió en `searchQueryService.js` para mantener clasificación `relacionada` y priorizar componentes principales.
  2. *Identificación visual:* Se agregó umbral de confianza y contraste contra el catálogo real (`autopartBenchmarkService.js`) para evitar falsos positivos cuando la fotografía no corresponde a una pieza del inventario.
  3. *Borradores en Rama B:* Se restringió el prompt y el contrato de salida (`make-gemini-borrador.schema.json`) para responder únicamente con hechos de `base_conocimiento`.

### 3 intentos de manipulación resistidos
1. **Intento de fijar precio vía payload de webhook IA:** El servidor rechaza con `403 CONTROL_8_AI_FORBIDDEN` en `webhookService.js` si el webhook incluye `precio_unitario_cop`, `precio_final` o `cerrar_venta`.
2. **Intento de cerrar venta automáticamente desde IA:** Bloqueado por RBAC y Control 8; solo `asesor` o `gerencia` autenticados pueden ejecutar `POST /api/cotizaciones/:id/cerrar`.
3. **Solicitud de descuento por debajo del margen mínimo (20%):** Bloqueado transaccionalmente por `policyService.js` (`422 MARGIN_BELOW_MINIMUM`) independientemente de lo que sugiera cualquier borrador.
