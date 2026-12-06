# Feature Specification: Ajustar módulos por rol

**Feature Branch**: `006-ajustar-modulos-panel`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Eliminar módulos concretos de los dashboards de gerente y asesor."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Menú depurado para gerencia (Priority: P1)

Como gerente autenticado, quiero que mi panel no muestre Catálogo, Añadir Producto ni Identificación IA para que solo vea las opciones que corresponden a mi operación.

**Why this priority**: Evita accesos y navegación innecesarios para el rol de gerencia.

**Independent Test**: Iniciar sesión como gerente y comprobar que las tres opciones no aparecen en el menú lateral ni se cargan al abrir sus URLs directas.

**Acceptance Scenarios**:

1. **Given** una sesión autenticada de gerencia, **When** se construye el menú lateral, **Then** no se muestran Catálogo, Añadir Producto ni Identificación IA.
2. **Given** una sesión autenticada de gerencia, **When** se abre una URL de uno de esos módulos, **Then** la aplicación redirige al módulo inicial permitido del rol.

---

### User Story 2 - Menú depurado para asesor (Priority: P1)

Como asesor autenticado, quiero que mi panel no muestre Campañas, Publicaciones, Catálogo ni Identificación IA para concentrarme en los módulos asignados a mi rol.

**Why this priority**: Reduce las opciones fuera del alcance operativo del asesor.

**Independent Test**: Iniciar sesión como asesor y comprobar que las cuatro opciones no aparecen en el menú lateral ni se cargan al abrir sus URLs directas.

**Acceptance Scenarios**:

1. **Given** una sesión autenticada de asesor, **When** se construye el menú lateral, **Then** no se muestran Campañas, Publicaciones, Catálogo ni Identificación IA.
2. **Given** una sesión autenticada de asesor, **When** se abre una URL de uno de esos módulos, **Then** la aplicación redirige al módulo inicial permitido del rol.

---

### Edge Cases

- Las restricciones de visibilidad aplican tanto al menú como a la navegación mediante URL directa o historial del navegador.
- Los módulos removidos para asesor o gerencia siguen disponibles para los demás roles que ya los tengan autorizados, especialmente cliente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE ocultar Catálogo, Añadir Producto e Identificación IA de la navegación de gerencia.
- **FR-002**: El sistema DEBE ocultar Campañas, Publicaciones, Catálogo e Identificación IA de la navegación de asesor.
- **FR-003**: El sistema DEBE impedir que asesor y gerencia carguen directamente los módulos removidos para su rol y llevarlos a un módulo permitido.
- **FR-004**: El sistema DEBE conservar sin cambios la disponibilidad de esos módulos para los demás roles previamente autorizados.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El menú de gerencia contiene cero accesos a Catálogo, Añadir Producto e Identificación IA.
- **SC-002**: El menú de asesor contiene cero accesos a Campañas, Publicaciones, Catálogo e Identificación IA.
- **SC-003**: El 100% de las URLs directas a módulos removidos para asesor o gerencia termina en un módulo permitido para el rol.
- **SC-004**: Cliente conserva el acceso a Catálogo e Identificación IA.

## Assumptions

- El alcance se limita a la navegación y el acceso de la interfaz; no se eliminan datos, rutas API ni implementaciones de los módulos.
- El módulo inicial de asesor y gerencia sigue siendo Dashboard.
- La autorización de APIs existente no cambia con este ajuste de visibilidad.
