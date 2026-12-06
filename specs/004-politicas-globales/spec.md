# Feature Specification: Spec 004 — Políticas Globales

**Feature Branch**: `004-politicas-globales`
**Created**: 2026-12-06
**Status**: Approved
**Trazabilidad**: `insumo-03` (8 controles, permisos por rol, gobierno de IA), `insumo-02` (reglas de negocio), reglas aprobadas por el usuario

## User Scenarios & Testing

### User Story 1 - Autenticación, RBAC y Control de Acceso (Controles 1 y 2) (Priority: P1)

Como administrador de seguridad, quiero que todo acceso a la API y a las vistas protegidas requiera autenticación válida y aplique permisos estrictos por rol (`cliente`, `asesor`, `gerencia`), ocultando costos/márgenes/cartera a `cliente` y `asesor`, y restringiendo cambios de precios y reglas de negocio exclusivamente a `gerencia`.

**Independent Test**: Intentar acceder sin token a `/api/cotizaciones` → `401`. Consultar catálogo como `cliente` o `asesor` → campo `costo_promedio_cop` ausente. Intentar cambiar precio o regla de negocio como `asesor` → `403 Forbidden`. Intentar como `gerencia` → `200 OK` + auditoría registrada.

**Acceptance Scenarios**:

1. **Given** una petición sin sesión/token válido a endpoints protegidos, **When** llega al backend, **Then** se rechaza con HTTP `401`.
2. **Given** un usuario autenticado con rol `cliente`, **When** consulta cotizaciones, **Then** solo ve las propias y nunca ve costos, márgenes ni cartera.
3. **Given** un usuario autenticado con rol `asesor`, **When** intenta modificar `precio_cop` de un producto o `configuracion_negocio`, **Then** el sistema responde HTTP `403`.

---

### User Story 2 - Reglas de Negocio Transversales Configurables (Priority: P1)

Como usuario de `gerencia`, quiero administrar dinámicamente desde API/interfaz las reglas globales del negocio sin modificar código fuente:
- Existencias: `stock_fisico >= cantidad_solicitada` (bloqueo de negativos).
- Vigencia de cotizaciones: `15` días calendario por defecto.
- Margen bruto mínimo: `20%` por defecto.
- Descuentos por `tipo_cliente`: `0%` por defecto si no existe regla explícita.

**Acceptance Scenarios**:

1. **Given** `margen_minimo = 0.20`, **When** se intenta cotizar o fijar un precio cuyo margen bruto `(precio - costo_promedio_cop) / precio` sea menor a `0.20`, **Then** el sistema bloquea la operación (HTTP `422`), salvo autorización explícita de `gerencia` registrada en auditoría.
2. **Given** un `tipo_cliente` sin regla en `descuentos_tipo_cliente`, **When** se calcula precio automático, **Then** se aplica `0%` de descuento.
3. **Given** `gerencia` actualiza la vigencia de 15 a 10 días, **When** se crea una nueva cotización, **Then** usa 10 días y el cambio queda registrado en `auditoria_cambios`.

---

### User Story 3 - Cumplimiento Ley 1581, Auditoría Inmutable y Gobierno de IA (Controles 3, 4, 5, 6, 7 y 8) (Priority: P1)

Como oficial de cumplimiento y jurado evaluador, quiero verificar que:
- Ninguna solicitud se procesa sin `autorizacion_ley_1581 = true`.
- La autorización de seguimiento automático es separada y **sin marcar por defecto** (`false`).
- Todo cambio en precios, cotizaciones, cierres y configuración registra usuario y marca de tiempo en `auditoria_cambios`.
- Las claves/secretos nunca aparecen en frontend, logs ni respuestas API.
- La IA (Gemini vía Make) no puede fijar precios ni cerrar ventas.

**Acceptance Scenarios**:

1. **Given** una actualización de precio o cierre de cotización, **When** se completa, **Then** existe un registro en `auditoria_cambios` con `usuario_correo`, `rol`, `entidad`, `entidad_id`, `accion`, `datos_anteriores`, `datos_nuevos` y `creado_en`.

---

### User Story 4 - Políticas de Seguridad Aplicables a GCP y Contenedores (Priority: P2)

Como arquitecto de plataforma, quiero que el contenedor y la configuración de GCP apliquen usuario no-root, cabeceras HTTP de seguridad (`helmet` / CSP básico), CORS restringido por variable de entorno, secretos vía Secret Manager y cuenta de servicio de mínimo privilegio documentada.

## Requirements

### Functional Requirements

- **FR-001**: Middleware global de autenticación JWT/sesión y autorización RBAC por rol (`cliente`, `asesor`, `gerencia`).
- **FR-002**: Servicio centralizado de reglas de negocio (`configuracion_negocio` y `descuentos_tipo_cliente`) consumido por Spec 001 y Spec 003.
- **FR-003**: Middleware y servicio de auditoría (`auditoria_cambios`) para toda mutación crítica.
- **FR-004**: Validación global de Ley 1581 y separación de autorización de seguimiento (`false` por defecto).
- **FR-005**: Seguridad HTTP (`helmet`, CORS configurable, sanitización/oculta stack traces en producción, redacción de secretos en logs JSON).
- **FR-006**: Política de despliegue GCP de mínimo privilegio documentada y reflejada en `cloudbuild.yaml` y scripts de setup.

### Key Entities

- `usuarios`, `configuracion_negocio`, `descuentos_tipo_cliente`, `auditoria_cambios`.

## Success Criteria

- **SC-001**: Los 8 controles de `insumo-03` tienen implementación verificable y pruebas automatizadas que demuestran rechazo ante accesos no autorizados, fuga de costos, falta de Ley 1581, margen insuficiente y fijación de precios por IA.
- **SC-002**: Todas las reglas de negocio son modificables en caliente por `gerencia` sin reiniciar el servidor ni editar código.
