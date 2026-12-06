---

description: "Task list for ajustar módulos por rol"
---

# Tasks: Ajustar módulos por rol

**Input**: Design documents from `/specs/006-ajustar-modulos-panel/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/role-navigation.md

**Tests**: Se incluyen porque la constitución exige una verificación automatizada del cambio de control de acceso de interfaz.

**Organization**: Las tareas se agrupan por historia de usuario y conservan una prueba independiente para cada ajuste de rol.

## Phase 1: Setup

**Purpose**: Preparar la verificación de la matriz de navegación existente.

- [X] T001 Revisar las asignaciones vigentes y el contrato de roles en public/app.js y specs/006-ajustar-modulos-panel/contracts/role-navigation.md

---

## Phase 2: User Story 1 - Menú depurado para gerencia (Priority: P1) 🎯 MVP

**Goal**: Gerencia no ve ni puede abrir Catálogo, Añadir Producto o Identificación IA.

**Independent Test**: Ejecutar la prueba de navegación y comprobar que esos tres módulos no incluyan `gerencia`; confirmar que una URL de ellos deriva a Dashboard.

- [X] T002 [P] [US1] Crear pruebas de la matriz de gerencia y de alternativa de URL en tests/unit/navigationRoles.test.js
- [X] T003 [US1] Retirar `gerencia` de los módulos Catálogo, Añadir Producto e Identificación IA en public/app.js

**Checkpoint**: Gerencia solo recibe módulos permitidos mediante menú y navegación directa.

---

## Phase 3: User Story 2 - Menú depurado para asesor (Priority: P1)

**Goal**: Asesor no ve ni puede abrir Campañas, Publicaciones, Catálogo o Identificación IA.

**Independent Test**: Ejecutar la prueba de navegación y comprobar que esos cuatro módulos no incluyan `asesor`; confirmar que una URL de ellos deriva a Dashboard.

- [X] T004 [P] [US2] Extender pruebas de la matriz de asesor y preservación de cliente en tests/unit/navigationRoles.test.js
- [X] T005 [US2] Retirar `asesor` de los módulos Campañas, Publicaciones, Catálogo e Identificación IA en public/app.js

**Checkpoint**: Asesor solo recibe módulos permitidos mediante menú y navegación directa; cliente conserva Catálogo e Identificación IA.

---

## Phase 4: Validation

**Purpose**: Verificar el cambio completo y documentar los resultados.

- [X] T006 Ejecutar npm test y validar los escenarios de specs/006-ajustar-modulos-panel/quickstart.md

## Dependencies & Execution Order

- T001 precede a T002 y T004.
- T002 precede a T003; T004 precede a T005.
- T003 y T005 modifican el mismo archivo y se ejecutan en orden.
- T006 depende de T003 y T005.

## Parallel Opportunities

- T002 y T004 pueden diseñarse en paralelo, pero se consolidan en el mismo archivo de prueba antes de ejecutar.

## Implementation Strategy

1. Crear una prueba que extraiga y valide las asignaciones de roles del origen de navegación.
2. Ajustar las siete asignaciones solicitadas en la matriz única.
3. Ejecutar la suite existente para comprobar que no se altera otro comportamiento.
