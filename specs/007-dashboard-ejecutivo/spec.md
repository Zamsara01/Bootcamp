# Feature Specification: Dashboard ejecutivo

**Feature Branch**: `007-dashboard-ejecutivo`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Rediseñar la dashboard principal como panel ejecutivo inspirado en Power BI, con datos reales, filtros, permisos y documentación."

## Clarifications

### Session 2026-12-06

- Q: ¿Cómo debe manejarse el alcance comercial del asesor sin una asignación de responsable en ventas y cotizaciones? → A: Mostrar métricas globales autorizadas, sin atribuirlas a un asesor específico.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visión ejecutiva del negocio (Priority: P1)

Como gerente autenticado, quiero abrir una dashboard ejecutiva clara para conocer en pocos segundos el estado de ventas, cotizaciones, inventario, clientes y actividad del negocio con información real del período seleccionado.

**Why this priority**: La gerencia necesita priorizar decisiones comerciales y operativas con indicadores comprobables, sin exponer datos sensibles a otros roles.

**Independent Test**: Con datos reales de PostgreSQL, seleccionar un período y comprobar que los KPI, gráficos, actividad y alertas reflejan únicamente información del intervalo aplicable.

**Acceptance Scenarios**:

1. **Given** una sesión de gerencia y datos registrados, **When** abre la dashboard, **Then** ve ventas totales, número de ventas, cotizaciones pendientes y su valor, productos con stock bajo y clientes registrados con etiquetas claras.
2. **Given** datos suficientes para comparar períodos, **When** selecciona un período, **Then** cada KPI temporal muestra una comparación verificable contra el período anterior equivalente, sin porcentajes inventados.
3. **Given** no existen datos suficientes para un gráfico o comparación, **When** se carga la dashboard, **Then** muestra un estado vacío útil y no una visualización engañosa.

---

### User Story 2 - Seguimiento comercial para asesor (Priority: P1)

Como asesor autenticado, quiero una dashboard que priorice mis cotizaciones, ventas y actividad comercial relevantes para actuar sobre pendientes, respetando los permisos y datos realmente disponibles.

**Why this priority**: El asesor debe reconocer rápidamente sus prioridades sin acceder a información no autorizada.

**Independent Test**: Iniciar sesión como asesor y verificar que las métricas, actividad y enlaces corresponden al alcance de datos aprobado para el rol y que no muestran campos restringidos.

**Acceptance Scenarios**:

1. **Given** una sesión de asesor, **When** abre la dashboard, **Then** solo recibe indicadores y navegación autorizados para ese rol.
2. **Given** un asesor selecciona un período, **When** los datos cambian, **Then** las métricas temporales y gráficos se actualizan de forma consistente.

---

### User Story 3 - Exploración por período y detalle (Priority: P2)

Como usuario autorizado de la dashboard, quiero seleccionar Hoy, últimos 7 o 30 días, este mes, este año o un rango personalizado y abrir el módulo relacionado desde métricas, gráficos o actividad para investigar el detalle.

**Why this priority**: Los indicadores son útiles cuando permiten revisar rápidamente su causa sin perder el contexto.

**Independent Test**: Cambiar entre cada filtro de fecha y validar que todos los datos temporales se actualizan de forma coherente, mientras los indicadores acumulados se identifican como tales.

**Acceptance Scenarios**:

1. **Given** la dashboard cargada, **When** el usuario escoge un período predefinido o válido personalizado, **Then** todos los KPI y gráficos temporales reflejan ese intervalo.
2. **Given** un indicador acumulado no depende del período, **When** cambia el filtro, **Then** el indicador permanece claramente identificado como acumulado.
3. **Given** el usuario tiene permiso para un módulo relacionado, **When** activa un KPI, gráfico o elemento de actividad, **Then** navega al detalle aplicable.

---

### Edge Cases

- Un rango personalizado inválido, vacío o invertido muestra una corrección comprensible y no consulta datos incorrectos.
- La dashboard muestra estados de carga, error y sin datos sin romper la distribución visual.
- Los indicadores y gráficos no revelan costo promedio, margen, cartera u otra información restringida al asesor.
- La visualización no crea, modifica ni cierra ventas, cotizaciones, productos o inventario.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE obtener en una respuesta agregada datos reales y autorizados para la dashboard, sin datos simulados ni cálculos comerciales duplicados en el cliente.
- **FR-002**: La dashboard DEBE presentar los KPI de ventas totales, número de ventas, cotizaciones pendientes, valor de cotizaciones pendientes, productos con stock bajo y clientes registrados, indicando cuáles son temporales o acumulados.
- **FR-003**: La dashboard DEBE presentar solo gráficos útiles y respaldados por datos: evolución de ventas, distribución de ventas, estados de cotización e inventario.
- **FR-004**: El sistema DEBE ofrecer filtros de hoy, últimos 7 días, últimos 30 días, este mes, este año y rango personalizado, y aplicarlos consistentemente a los datos temporales.
- **FR-005**: El sistema DEBE comparar un KPI temporal con su período anterior equivalente únicamente cuando existan datos suficientes y DEBE indicar la tendencia sin inventar valores.
- **FR-006**: La dashboard DEBE mostrar actividad reciente compacta de ventas, cotizaciones, clientes y alertas de inventario, con enlaces solo hacia módulos autorizados.
- **FR-007**: El sistema DEBE adaptar el conjunto de datos, indicadores y navegación de la dashboard al rol autenticado y aplicar esa restricción también en el backend.
- **FR-008**: El sistema DEBE mantener las reglas existentes de stock, vigencia, margen y descuentos; la dashboard es estrictamente de consulta.
- **FR-009**: La dashboard DEBE responder de forma usable en escritorio, tableta y móvil, con cargas, errores, estados vacíos y ayudas contextuales discretas.
- **FR-010**: La implementación DEBE documentar indicadores, fórmulas, fuentes de datos, endpoint, roles y filtros en `Docs/Architecture/DASHBOARD.md`.
- **FR-011**: El asesor DEBE recibir métricas globales autorizadas, sin atribuir ventas o cotizaciones a un asesor específico, pues el modelo actual no registra esa responsabilidad.

### Key Entities

- **Venta**: Operación cerrada con fecha, cliente, producto, cantidad y valor.
- **Cotización**: Solicitud operativa con fecha, estado, valor cotizado y responsable de respuesta disponible.
- **Producto e Inventario**: Referencia y existencias físicas usadas para alertas de disponibilidad.
- **Cliente**: Registro comercial usado para el total acumulado y la actividad de altas.
- **Usuario autenticado**: Rol que limita los datos de la respuesta y los destinos de navegación.
- **Filtro de período**: Intervalo validado que aplica a métricas y gráficos temporales.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Los seis KPI requeridos coinciden con sus consultas de fuente para un período seleccionado y no muestran valores simulados.
- **SC-002**: El 100% de los KPI y gráficos temporales de la respuesta cambia coherentemente al cambiar entre los seis filtros admitidos.
- **SC-003**: Una sesión de asesor no recibe campos o agregados restringidos para gerencia en la respuesta de la dashboard.
- **SC-004**: Cada gráfico sin datos suficientes muestra un estado vacío en lugar de una interpretación visual.
- **SC-005**: En anchos de escritorio, tableta y móvil, los KPI, filtros y gráficos permanecen legibles sin desbordamiento horizontal involuntario.
- **SC-006**: La documentación de arquitectura describe cada indicador implementado, su fórmula, fuente, endpoint, diferencias por rol y filtros.

## Assumptions

- Se conservan Node.js, Express, PostgreSQL y la arquitectura actual de frontend estático con JavaScript modular.
- El rediseño se limita a la dashboard principal y no modifica la identidad visual global ni otros módulos.
- Clientes no reciben la dashboard operativa; su experiencia actual de catálogo permanece sin cambios.
- Los filtros temporales no cambian indicadores acumulados como el total de clientes registrados; estos se etiquetan como acumulados.
- El asesor consulta métricas globales autorizadas; no se agregan campos de responsable ni se infieren atribuciones personales.
