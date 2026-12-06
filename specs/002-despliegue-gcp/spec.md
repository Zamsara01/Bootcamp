# Feature Specification: Spec 002 — Despliegue GCP

**Feature Branch**: `002-despliegue-gcp`
**Created**: 2026-12-06
**Status**: Approved
**Trazabilidad**: `insumo-01`, `insumo-03` (Control 4, página de decisiones de nube), `insumo-06` (`despliegue.txt`), `ADR-002`

## User Scenarios & Testing

### User Story 1 - Paridad Local con Docker y Docker Compose (Priority: P1)

Como desarrollador o evaluador, quiero levantar toda la aplicación (Node.js/Express + PostgreSQL con migraciones y seed) mediante un único comando `docker compose up --build` en entorno local, manteniendo la persistencia de los datos tras reiniciar los contenedores.

**Independent Test**: Ejecutar `docker compose up -d`, crear una cotización, ejecutar `docker compose restart`, y comprobar que la cotización persiste y el endpoint `/health` responde `200 OK`.

**Acceptance Scenarios**:

1. **Given** un entorno con Docker y `.env` configurado a partir de `.env.example`, **When** se ejecuta `docker compose up --build`, **Then** PostgreSQL inicia saludable, se ejecutan migraciones + seed idempotente y Express responde en `/health` y en la interfaz web.
2. **Given** datos modificados en PostgreSQL dentro de Docker, **When** se reinician los contenedores, **Then** los datos permanecen intactos en el volumen persistente.

---

### User Story 2 - Imagen Docker Lista para Producción en Cloud Run (Priority: P1)

Como arquitecto/devops, quiero un `Dockerfile` multi-stage seguro (usuario no-root, solo dependencias de producción, soporte para `PORT` inyectado por Cloud Run y conexión tanto por `DATABASE_URL` TCP como por socket Unix de Cloud SQL `/cloudsql/...`) para que exactamente la misma imagen corra en local y en Google Cloud Run.

**Acceptance Scenarios**:

1. **Given** el `Dockerfile` del proyecto, **When** se construye la imagen Docker, **Then** el contenedor arranca como usuario no privilegiado, expone el puerto configurable `PORT` (8080 por defecto en Cloud Run) y pasa el healthcheck `/health` y `/ready`.

---

### User Story 3 - Pipeline e Infraestructura Reproducible en GCP sin Despliegue Automático de Costes (Priority: P2)

Como administrador de infraestructura, quiero contar con `cloudbuild.yaml`, scripts reproducibles de aprovisionamiento `gcloud` (Artifact Registry, Cloud SQL PostgreSQL, Secret Manager, Cloud Run) y documentación completa de despliegue (`Docs/Guides/gcp-deployment.md` y `Docs/Architecture/cloud-decisions.md`), sin ejecutar recursos facturables hasta recibir autorización explícita.

**Acceptance Scenarios**:

1. **Given** los artefactos de despliegue en el repositorio, **When** se validan sintácticamente (`docker build`, `docker compose config`, validación de `cloudbuild.yaml` y scripts bash), **Then** no contienen credenciales reales, referencian Secret Manager para secretos y cumplen las políticas de Spec 004.

## Requirements

### Functional Requirements

- **FR-001**: Proveer `Dockerfile` multi-stage optimizado y `.dockerignore` excluyendo secretos, datos temporales y `node_modules`.
- **FR-002**: Proveer `docker-compose.yml` con servicio `app` (Express) y `db` (PostgreSQL 16 con volumen persistente y healthcheck).
- **FR-003**: Configurar la app por variables de entorno (`.env.example` documentado) sin valores sensibles hardcodeados.
- **FR-004**: Exponer `/health` (liveness) y `/ready` (readiness verificando conexión a PostgreSQL).
- **FR-005**: Proveer `cloudbuild.yaml` para construir imagen, subir a Artifact Registry y desplegar a Cloud Run con secretos montados desde Secret Manager y conexión a Cloud SQL.
- **FR-006**: Documentar en `Docs/Architecture/cloud-decisions.md` y `Docs/Guides/gcp-deployment.md` los servicios aprobados (`Cloud Run`, `Artifact Registry`, `Cloud SQL`, `Secret Manager`, `Cloud Build`), costos estimados y pasos exactos de despliegue manual/CI.

### Key Entities

- Configuraciones de entorno, manifiestos Docker y definición declarativa de despliegue GCP.

## Success Criteria

- **SC-001**: `docker compose config` y la construcción de la imagen Docker (`docker build`) finalizan sin errores.
- **SC-002**: Ningún secreto ni identificador privado de proyecto GCP aparece hardcodeado en el repositorio.
- **SC-003**: La aplicación distingue entorno local vs GCP únicamente por variables de entorno (`NODE_ENV`, `DATABASE_URL`, `CLOUD_SQL_CONNECTION_NAME`).
