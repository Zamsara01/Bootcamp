# AGENTS.md — Guía para Agentes de IA

Este repositorio utiliza **Spec-Driven Development (SDD)** con **GitHub Spec Kit**. Todo agente de IA que trabaje en este proyecto debe respetar estrictamente este flujo y sus reglas.

## Principios Operativos

1. **No inventar requisitos ni stack tecnológico:** Antes de especificar o planificar, confirmar con el usuario los objetivos del producto, restricciones y tecnologías aprobadas.
2. **No implementar sin especificación y plan:** Ninguna funcionalidad debe escribirse directamente en código sin haber pasado por el flujo `Constitution -> Specify -> Plan -> Tasks -> Implement`.
3. **Respetar la estructura de Spec Kit:** No modificar ni duplicar manualmente los archivos internos de `.specify/` salvo mediante los comandos oficiales de `specify` o las habilidades `/speckit-*`.
4. **Separación de responsabilidades:**
   - Las especificaciones funcionales y planes por funcionalidad viven en `specs/NNN-<feature>/`.
   - La documentación técnica transversal, investigaciones y ADRs viven en `Docs/`.
5. **Justificación de decisiones:** Toda decisión arquitectónica relevante debe quedar registrada en `Docs/Decisions/` (ADR) o en la sección correspondiente de `plan.md`.

## Flujo Clásico Obligatorio

1. **Constitution (`/speckit-constitution`):** Verificar y respetar `.specify/memory/constitution.md`.
2. **Specify (`/speckit-specify`):** Definir qué se construye y por qué (`spec.md`), sin detalles de implementación prematuros.
3. **Clarify (`/speckit-clarify`):** Resolver ambigüedades antes de pasar a diseño técnico.
4. **Plan (`/speckit-plan`):** Diseñar cómo se construye (`plan.md`, `research.md`, `data-model.md`, `contracts/`).
5. **Tasks (`/speckit-tasks`):** Generar tareas atómicas y trazables (`tasks.md`).
6. **Analyze (`/speckit-analyze`):** Validar consistencia entre especificación, plan y tareas.
7. **Implement (`/speckit-implement`):** Implementar únicamente lo definido en `tasks.md`.

## Referencias

- Constitución del proyecto: `.specify/memory/constitution.md`
- Estándares de documentación: `Docs/Guides/documentation-standards.md`
- Flujo integrado: `.specify/workflows/speckit/workflow.yml`
