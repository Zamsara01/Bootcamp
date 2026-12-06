# Estándares de Documentación

Este documento define las reglas para crear, organizar y mantener la documentación y las especificaciones del proyecto bajo **Spec-Driven Development (SDD)**.

## 1. Formato y Nomenclatura

- **Formato principal:** Markdown (`.md`) en UTF-8.
- **Nombres descriptivos y consistentes:**
  - En `Docs/`, usar `kebab-case.md` en minúsculas (por ejemplo, `documentation-standards.md`, `adr-001-database-engine.md`).
  - En `specs/`, respetar el formato generado por Spec Kit: `NNN-<feature-slug>/` con numeración secuencial de 3 dígitos (`001-`, `002-`, etc.).

## 2. Separación de Responsabilidades

| Ubicación | Qué contiene | Qué NO debe contener |
| :--- | :--- | :--- |
| `.specify/memory/constitution.md` | Principios rectores, estándares transversales y gobernanza del proyecto. | Requisitos de una funcionalidad puntual. |
| `specs/NNN-<feature>/` | Artefactos SDD por funcionalidad: `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`, `contracts/`. | Documentación general del repositorio o guías de uso globales. |
| `Docs/Architecture/` | Visión global de arquitectura, diagramas de sistema y límites entre módulos. | Listas de tareas o historias de usuario. |
| `Docs/Research/` | Estudios técnicos, pruebas de concepto, comparativas transversales e insumos de partida (`Docs/Research/insumos/`). | Decisiones finales aprobadas (estas pasan a `Docs/Decisions/`). |
| `Docs/Decisions/` | Architecture Decision Records (`ADR-NNN-<titulo>.md`) con contexto, alternativas y justificación. | Especificaciones funcionales de producto. |
| `Docs/Guides/` | Guías operativas, estándares de equipo y manuales de contribución. | Código fuente o configuraciones locales privadas. |
| `data/raw/` | Datasets y bases de datos fuente originales (CSV, etc.). | Documentación narrativa o especificaciones funcionales. |

## 3. Numeración Secuencial

- **Especificaciones:** Asignada secuencialmente por `.specify/scripts/bash/create-new-feature.sh` (`001-...`, `002-...`).
- **ADRs:** Numeración secuencial en `Docs/Decisions/` (`ADR-001-...`, `ADR-002-...`). Cada ADR debe indicar estado (`Proposed`, `Accepted`, `Superseded`), fecha, contexto, decisión, alternativas evaluadas y consecuencias.

## 4. Trazabilidad

Toda implementación debe mantener trazabilidad bidireccional:

1. **Requisito (`spec.md`)** → define el qué y el porqué con criterios de aceptación verificables.
2. **Diseño (`plan.md`)** → traduce los requisitos en arquitectura, modelo de datos y contratos, referenciando los ADRs aplicables.
3. **Tareas (`tasks.md`)** → descompone el plan en unidades ejecutables vinculadas a los requisitos de `spec.md`.
4. **Implementación y pruebas** → cada cambio en código debe corresponder a una tarea definida en `tasks.md`.

## 5. Mantenimiento y Vigencia

- La documentación es parte del entregable: un cambio en requisitos, arquitectura o decisiones técnicas requiere actualizar en el mismo ciclo el archivo correspondiente (`spec.md`, `plan.md`, `Docs/Decisions/` o `Docs/Architecture/`).
- No se debe conservar documentación obsoleta sin marcar su estado (`Deprecated` o `Superseded`).
