# Bootcamp

Proyecto inicializado con **Spec-Driven Development (SDD)** mediante **GitHub Spec Kit** (`specify-cli`).

> **Estado actual:** Base metodológica y documental configurada. Aún no se han definido requisitos funcionales ni stack tecnológico del producto.

## Estructura del Proyecto

| Ruta | Responsabilidad |
| :--- | :--- |
| `.specify/` | Configuración, plantillas, scripts y memoria (constitución) administrados por GitHub Spec Kit. |
| `.agents/skills/` | Habilidades SDD integradas para el agente de IA (Antigravity). |
| `specs/` | Especificaciones funcionales, planes técnicos y listas de tareas por funcionalidad (`NNN-<nombre>/`). |
| `Docs/Architecture/` | Documentación técnica de arquitectura del sistema. |
| `Docs/Research/` | Investigaciones técnicas, análisis de viabilidad e insumos de partida (`Docs/Research/insumos/`). |
| `Docs/Decisions/` | Architecture Decision Records (ADRs) con las decisiones técnicas justificadas. |
| `Docs/Guides/` | Guías operativas y estándares del proyecto (incluye [estándares de documentación](Docs/Guides/documentation-standards.md)). |
| `data/raw/` | Conjuntos de datos y bases de datos fuente en formato CSV sin modificar. |
| `AGENTS.md` | Reglas y flujo de trabajo obligatorio para agentes de IA en este repositorio. |

## Flujo de Trabajo SDD (GitHub Spec Kit)

1. `/speckit-constitution` — Definir o actualizar los principios rectores en `.specify/memory/constitution.md`.
2. `/speckit-specify` — Crear la especificación funcional de una nueva característica en `specs/NNN-<feature>/spec.md`.
3. `/speckit-clarify` *(opcional)* — Resolver ambigüedades antes de diseñar la solución.
4. `/speckit-plan` — Generar el plan técnico de implementación en `specs/NNN-<feature>/plan.md`.
5. `/speckit-checklist` *(opcional)* — Validar la calidad y completitud de los requisitos.
6. `/speckit-tasks` — Desglosar el plan en tareas ejecutables en `specs/NNN-<feature>/tasks.md`.
7. `/speckit-analyze` *(opcional)* — Verificar consistencia cruzada entre `spec.md`, `plan.md` y `tasks.md`.
8. `/speckit-implement` — Ejecutar las tareas aprobadas.
9. `/speckit-converge` *(opcional)* — Evaluar el código existente y alinear tareas pendientes.

## Ejecución Local y Pruebas

1. Levantar la aplicación y PostgreSQL con Docker Compose:
   ```bash
   docker compose up --build
   ```
   Abrir `http://localhost:8080` (usuarios de prueba: `cliente@carsystem.test`, `asesor@carsystem.test`, `gerencia@carsystem.test`; contraseña por defecto `Carsystem2026!`).
2. Ejecutar pruebas unitarias:
   ```bash
   npm test
   ```
3. Ejecutar pruebas de integración contra PostgreSQL:
   ```bash
   npm run test:integration
   ```

Para el detalle de despliegue en GCP consulta [Docs/Guides/gcp-deployment.md](Docs/Guides/gcp-deployment.md) y para Make + AppSheet [Docs/Guides/make-appsheet-setup.md](Docs/Guides/make-appsheet-setup.md).

Para más detalles sobre convenciones y trazabilidad, consulta [Docs/Guides/documentation-standards.md](Docs/Guides/documentation-standards.md).
