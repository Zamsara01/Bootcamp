# Implementation Plan: Spec 002 — Despliegue GCP

**Branch**: `002-despliegue-gcp` | **Date**: 2026-12-06 | **Spec**: [spec.md](file:///opt/lampp/htdocs/bootcamp/specs/002-despliegue-gcp/spec.md)

## Technical Context

- **Contenedores**: `Dockerfile` multi-stage (`node:24-alpine`, usuario no-root `appuser`), `.dockerignore`, `docker-compose.yml` (PostgreSQL 16 + app Node.js con `healthcheck` y volumen persistente `pgdata`).
- **Configuración**: `.env.example` documentando todas las variables (`PORT`, `NODE_ENV`, `DATABASE_URL`, `CLOUD_SQL_CONNECTION_NAME`, `JWT_SECRET`, `WEBHOOK_TOKEN`, `CORS_ORIGIN`, etc.).
- **GCP**: `cloudbuild.yaml`, script de aprovisionamiento parametrizado `infra/gcp/setup-gcp.sh` (Artifact Registry, Cloud SQL, Secret Manager, Cloud Run, sin credenciales hardcodeadas y sin ejecutarse automáticamente).
- **Documentación**: `Docs/Architecture/cloud-decisions.md` y `Docs/Guides/gcp-deployment.md`.
