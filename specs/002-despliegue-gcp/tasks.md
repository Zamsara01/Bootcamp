# Tasks: Spec 002 — Despliegue GCP

- [ ] T201 Crear `Dockerfile` multi-stage no-root, `.dockerignore` y `.env.example`
- [ ] T202 Crear `docker-compose.yml` con PostgreSQL 16 persistente, healthchecks y arranque automático (migraciones + seed + servidor)
- [ ] T203 Implementar endpoints `/health` y `/ready` en Express
- [ ] T204 Crear `cloudbuild.yaml` y `infra/gcp/setup-gcp.sh` para Artifact Registry, Cloud SQL, Secret Manager y Cloud Run (sin ejecutar recursos reales)
- [ ] T205 Documentar `Docs/Architecture/cloud-decisions.md` y `Docs/Guides/gcp-deployment.md`
- [ ] T206 Validar `docker compose config`, `docker build` y arranque real de contenedores locales con persistencia tras reinicio
