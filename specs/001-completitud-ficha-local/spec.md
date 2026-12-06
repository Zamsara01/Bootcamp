# Feature Specification: Spec 001 — Completitud y Ficha Local

**Feature Branch**: `001-completitud-ficha-local`
**Created**: 2026-12-06
**Status**: Approved
**Trazabilidad**: `insumo-01`, `insumo-02` (componentes 1–5 y 8), `insumo-04`, `data/raw/*.csv`

## User Scenarios & Testing

### User Story 1 - Catálogo y Ficha Local de Producto (Priority: P1)

Como usuario autenticado (`cliente`, `asesor` o `gerencia`), quiero consultar el catálogo de las 12 referencias reales cargadas desde `data/raw/productos.csv` e `inventario.csv`, filtrarlas por marca, categoría/línea y compatibilidad (vehículo/año), y abrir la ficha local detallada de cada SKU con su precio, disponibilidad, garantía y especificaciones.

**Independent Test**: Iniciar la aplicación local con PostgreSQL sembrado desde `data/raw/`, consultar `GET /api/productos` y filtrar por `marca`, `categoria` y `compatibilidad`, abriendo la ficha local en el navegador sin exponer `costo_promedio_cop` a roles `cliente` ni `asesor`.

**Acceptance Scenarios**:

1. **Given** la base de datos sembrada con los 12 SKUs de `productos.csv` e `inventario.csv`, **When** se consulta el catálogo y se filtra por marca, categoría o compatibilidad, **Then** se retornan únicamente las referencias coincidentes con su `precio_cop` y estado de disponibilidad.
2. **Given** un usuario con rol `cliente` o `asesor`, **When** abre la ficha local de un producto, **Then** visualiza `sku`, `producto`, `marca`, `referencia_fabricante`, `compatibilidad`, `especificacion`, `garantia_meses`, `precio_cop` y disponibilidad, pero nunca `costo_promedio_cop` ni margen.
3. **Given** un usuario con rol `gerencia`, **When** abre la ficha local o edita el precio de venta, **Then** puede ver `costo_promedio_cop`, `stock_fisico`, `stock_registrado` y actualizar `precio_cop` respetando el margen mínimo vigente.

---

### User Story 2 - Solicitud de Cotización con Completitud Obligatoria y Respuesta Automática / Bandeja Asesor (Priority: P1)

Como `cliente` o `asesor`, quiero registrar una solicitud de cotización validando completitud (cliente, SKU, cantidad > 0, `tipo_cliente`, `canal` y `autorizacion_ley_1581 = true`), para que el sistema evalúe `stock_fisico >= cantidad_solicitada`:
- **Rama A (con existencias):** calcula precio con descuento configurable del `tipo_cliente`, verifica margen mínimo, asigna vigencia configurable (15 días por defecto), registra `hora_respuesta` y marca `respondida_por = 'automatica'` en estado `Respondida`.
- **Rama B (sin existencias):** deja la cotización en estado `En bandeja` para atención del asesor (y posterior enriquecimiento con borrador/urgencia vía Spec 003).

**Independent Test**: Enviar una solicitud incompleta (sin `canal` o sin `autorizacion_ley_1581`) → rechazo HTTP `400`. Enviar una solicitud completa con stock suficiente → respuesta inmediata con precio, vigencia y `hora_respuesta`. Enviar solicitud con cantidad superior a `stock_fisico` → queda en `En bandeja` sin precio automático.

**Acceptance Scenarios**:

1. **Given** una solicitud con `canal` vacío o `autorizacion_ley_1581` en `false`, **When** se envía `POST /api/cotizaciones`, **Then** el sistema rechaza la operación con HTTP `400` indicando los campos faltantes.
2. **Given** un SKU con `stock_fisico >= cantidad`, **When** se registra la cotización, **Then** se calcula el precio aplicando el descuento del `tipo_cliente`, se valida el margen bruto mínimo (20% por defecto), se fija `vigencia_hasta` a +15 días y se registra `hora_respuesta` en PostgreSQL.
3. **Given** un SKU con `stock_fisico < cantidad`, **When** se registra la cotización, **Then** queda en estado `En bandeja`, sin precio fijado automáticamente.

---

### User Story 3 - Gestión de Bandeja, Cierre con Motivo y Descuento Transaccional de Inventario (Priority: P1)

Como `asesor` o `gerencia`, quiero confirmar o ajustar el precio de una cotización en bandeja, enviarla al cliente y cerrarla como `Ganada` o `Perdida` indicando obligatoriamente `motivo_cierre`, descontando `stock_fisico` de forma atómica únicamente cuando se cierra como `Ganada`.

**Independent Test**: Cerrar una cotización sin `motivo_cierre` → HTTP `400`. Cerrar una cotización vencida como `asesor` → bloqueado salvo autorización de `gerencia`. Cerrar como `Ganada` → decrementa `stock_fisico` en una transacción SQL y crea registro en `ventas`.

**Acceptance Scenarios**:

1. **Given** una cotización abierta, **When** se intenta cerrar sin `motivo_cierre`, **Then** el sistema retorna HTTP `400`.
2. **Given** una cotización en estado `Respondida` o `En bandeja` vigente y con `stock_fisico >= cantidad`, **When** el asesor la cierra como `Ganada`, **Then** en una transacción ACID (`SELECT ... FOR UPDATE`) se descuenta `stock_fisico` en `inventario`, se registra la venta en `ventas` y se guarda auditoría.
3. **Given** dos cierres simultáneos que compiten por el último stock disponible, **When** se ejecutan concurrentemente, **Then** solo el primero descuenta el stock y el segundo falla limpiamente (HTTP `409 Conflict`) sin dejar `stock_fisico < 0`.

---

### User Story 4 - Gestión Real de Clientes, Histórico e Indicadores Locales (Priority: P2)

Como `asesor` o `gerencia`, quiero consultar, crear y actualizar clientes en PostgreSQL, consultar el histórico separado (`cotizaciones_historico` con los 96 registros base) y visualizar los indicadores comparativos en tiempo real (mediana de tiempo de respuesta, tasa de cierre, % con canal, respuestas automáticas, cartera por segmento para `gerencia`).

**Acceptance Scenarios**:

1. **Given** el sistema sembrado, **When** se consultan los KPIs (`GET /api/indicadores`), **Then** se muestran por separado la línea base histórica (`cotizaciones_historico`) y los indicadores vivos de `cotizaciones`, actualizándose inmediatamente tras cada nueva cotización o cierre.

### Edge Cases

- Intento de crear cotización o cerrar venta que resultaría en `stock_fisico < 0` → bloqueo transaccional HTTP `409`.
- Cotización vencida (`hoy > vigencia_hasta`) → bloqueada para cierre por `asesor`, permitida únicamente por `gerencia` con registro de motivo en auditoría.
- Precio por debajo de `costo_promedio_cop / (1 - margen_minimo)` → bloqueado para `asesor` y rechazado por defecto salvo override explícito de `gerencia` auditado.

## Requirements

### Functional Requirements

- **FR-001**: Cargar de forma idempotente los 9 CSVs de `data/raw/` en PostgreSQL mediante migraciones y seed reproducible.
- **FR-002**: Proveer API REST CRUD y búsqueda para `productos`, `inventario`, `clientes`, `cotizaciones`, `ventas`, `campanas`, `interacciones`, `pqr`, `publicaciones` y `base_conocimiento`.
- **FR-003**: Servir interfaz web local HTML/CSS/JS desde Express con vistas diferenciadas por rol (`cliente`, `asesor`, `gerencia`), catálogo filtrable, ficha local de producto, formulario de solicitud, bandeja del asesor, panel de KPIs y administración de reglas.
- **FR-004**: Validar completitud obligatoria en solicitudes (`cliente_id` o datos de cliente, `sku`, `cantidad > 0`, `tipo_cliente`, `canal`, `autorizacion_ley_1581 = true`).
- **FR-005**: Evaluar existencias reales (`stock_fisico >= cantidad`) y ejecutar Rama A o Rama B según corresponda.
- **FR-006**: Exigir `motivo_cierre` al cerrar cotizaciones y descontar `stock_fisico` únicamente al cerrar como `Ganada` dentro de una transacción con bloqueo de fila.
- **FR-007**: Mantener `cotizaciones_historico` aislado de las `cotizaciones` nuevas para calcular correctamente la línea base vs. operación actual.
- **FR-008**: Asociar de forma idempotente en el seed las fotografías reales de `public/assets/images/productos/` a sus SKUs correspondientes en PostgreSQL (`imagen_url`, `imagen_nombre_original`) sin sobrescribir imágenes actualizadas manualmente por `gerencia`.

### Key Entities

- `productos`, `inventario`, `clientes`, `cotizaciones_historico`, `cotizaciones`, `ventas`, `campanas`, `interacciones`, `pqr`, `publicaciones`, `base_conocimiento`, `usuarios`.

## Success Criteria

- **SC-001**: Los 9 CSVs se cargan en PostgreSQL sin pérdida de registros y persisten tras reiniciar los contenedores Docker.
- **SC-002**: El flujo completo (catálogo → ficha local → solicitud Rama A/B → bandeja asesor → cierre con descuento de stock → actualización de KPIs) funciona de extremo a extremo contra PostgreSQL real.
- **SC-003**: Pruebas de integración verifican bloqueo ante campos incompletos, concurrencia de stock sin negativos y aislamiento por rol.

## Assumptions

- Los usuarios de prueba locales por rol (`cliente`, `asesor`, `gerencia`) se crean en el seed inicial con contraseñas configurables para desarrollo/evaluación.
