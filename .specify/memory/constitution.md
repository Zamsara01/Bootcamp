<!--
Sync Impact Report
- Version change: 0.1.0-draft -> 1.0.0 (Initial Ratification)
- Modified principles: Aligned to official constitution-template structure (Core Principles I-V)
- Added sections: Security, Data Governance & Cloud Constraints; Development Workflow & Testing Gates
- Removed sections: None
- Follow-up TODOs: None (all placeholders resolved with approved stack, business rules, and insumo-03 controls)
-->
# Carsystem 360 Constitution

## Core Principles

### I. Spec-Driven Development & Traceability
Every feature MUST follow the official Spec Kit lifecycle (`Constitution -> Specify -> Plan -> Tasks -> Implement`) under `specs/NNN-<feature>/`. Requirements MUST trace back to `Docs/Research/insumos/` and real datasets in `data/raw/`, and architectural decisions MUST be recorded in `Docs/Decisions/ADR-NNN-*.md`.

### II. Modular Architecture & Local-Production Parity
The system MUST use Node.js + Express.js (REST API + static HTML/CSS/JS frontend), PostgreSQL 16, and Docker / Docker Compose. Local execution MUST persist real data in PostgreSQL and behave identically to the Google Cloud Platform target (`Cloud Run`, `Cloud SQL for PostgreSQL`, `Artifact Registry`, `Secret Manager`, `Cloud Build`), differing only via environment configuration.

### III. Real Data Integrity & Configurable Business Rules
The application MUST load and operate on real data from `data/raw/*.csv` without mixing `cotizaciones_historico` with live `cotizaciones`. Commercial rules MUST be configurable in database/environment (never hardcoded) and audited upon change: `stock_fisico >= cantidad_solicitada` (with transactional locking), 15 calendar days quote validity, 20% minimum gross margin, and 0% default client-type discount.

### IV. Security, Privacy & Responsible AI (Controls 1-8)
Access MUST require role-based authentication (`cliente`, `asesor`, `gerencia`). `costo_promedio_cop`, margins, and `cartera` MUST remain hidden from `cliente` and `asesor`; only `gerencia` MAY modify prices or business rules. Quote requests MUST enforce mandatory completeness and explicit Ley 1581 consent, keeping follow-up authorization unchecked by default (max 2 messages, opt-out supported). Secrets MUST stay out of source code and UI. Gemini (invoked exclusively by Make) MUST ONLY classify urgency and draft responses from `base_conocimiento`, and MUST NEVER set prices, approve discounts, or close sales.

### V. Verifiable Testing & Auditability
Unit tests MUST verify business rules, RBAC isolation, and completeness validation; integration tests MUST verify API endpoints, stock concurrency, and webhook idempotency against PostgreSQL. Every critical mutation (prices, quotes, closures, policies) MUST record user, role, timestamp, and before/after state in `auditoria_cambios`.

## Security, Data Governance & Cloud Constraints

- Containers MUST run as a non-root user and expose `/health` and `/ready`.
- Production secrets (`PGPASSWORD`, `JWT_SECRET`, `WEBHOOK_TOKEN`) MUST be injected via GCP Secret Manager; Gemini API keys MUST reside only in Make connections.
- Billable GCP resources MUST NOT be provisioned or deployed without explicit user authorization.

## Development Workflow & Testing Gates

- Documentation MUST follow `Docs/Guides/documentation-standards.md`, keeping functional specs in `specs/` separated from cross-cutting technical docs in `Docs/`.
- No task or specification MAY be marked as `VALIDADO` until its automated tests and acceptance criteria are executed and verified against real persistence.

## Governance

This constitution supersedes ad-hoc practices across the repository; any exception MUST be justified via an ADR in `Docs/Decisions/`. Amendments MUST be applied through `/speckit-constitution` following semantic versioning (`MAJOR` for incompatible principle removals/redefinitions, `MINOR` for new principles or expanded guidance, `PATCH` for clarifications).

**Version**: 1.0.0 | **Ratified**: 2026-12-06 | **Last Amended**: 2026-12-06
