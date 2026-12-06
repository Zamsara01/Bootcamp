# Decisiones de Nube (GCP) — Carsystem 360

Este documento cumple el requisito de `insumo-03` ("página que documenta las decisiones de nube: dónde vive cada pieza y por qué") y `Spec 002`.

## 1. Dónde vive cada componente

| Pieza | Entorno Local | Entorno Producción (GCP) | Justificación |
| :--- | :--- | :--- | :--- |
| **Backend + Frontend** | Contenedor `app` (`docker-compose.yml`) | **Cloud Run** | Misma imagen Docker, escalado a cero, HTTPS administrado y sin gestión de VMs. |
| **Base de datos** | Contenedor `db` (`postgres:16-alpine`, volumen `pgdata`) | **Cloud SQL for PostgreSQL 16** | Paridad total de motor SQL, transacciones ACID y backups administrados. |
| **Imágenes Docker** | Daemon Docker local | **Artifact Registry** | Registro privado regional integrado con Cloud Build y Cloud Run. |
| **Secretos y claves** | Archivo `.env` (ignorado por Git) | **Secret Manager** | Cumple Control 4 (`insumo-03`): cero claves en código, interfaz o imagen Docker. |
| **CI/CD** | `docker compose up --build` | **Cloud Build** (`cloudbuild.yaml`) | Construcción y despliegue declarativo reproducible. |
| **Logs y métricas** | `stdout`/`stderr` JSON en Docker | **Cloud Logging / Cloud Monitoring** | Integrados nativamente con Cloud Run sin servicios adicionales. |
| **Automatización e IA** | Make + Gemini (conexión externa) | Make + Gemini (vía HTTPS hacia Cloud Run) | La clave de Gemini permanece en Make; Express valida y aplica Control 8. |

## 2. Seguridad en GCP (Spec 004)

- Contenedor ejecutándose como usuario no-root (`appuser`).
- Cuenta de servicio dedicada (`carsystem-run-sa`) con mínimo privilegio (`roles/cloudsql.client` y `roles/secretmanager.secretAccessor`).
- Conexión a Cloud SQL mediante Unix socket (`/cloudsql/<CONNECTION_NAME>`) sin exponer IP pública de base de datos cuando no es necesario.
