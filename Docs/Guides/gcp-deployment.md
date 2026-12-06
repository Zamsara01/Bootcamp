# Guía de Despliegue (Local y GCP)

## 1. Ejecución en Entorno Local (Docker Compose)

1. Copiar `.env.example` a `.env` (opcional para valores por defecto de desarrollo).
2. Levantar PostgreSQL y la aplicación:
   ```bash
   docker compose up --build
   ```
3. Acceder a `http://localhost:8080`.
4. Verificar salud:
   - `GET http://localhost:8080/health`
   - `GET http://localhost:8080/ready`
5. Usuarios de prueba locales (contraseña por defecto `Carsystem2026!`):
   - `cliente@carsystem.test` (rol `cliente`)
   - `asesor@carsystem.test` (rol `asesor`)
   - `gerencia@carsystem.test` (rol `gerencia`)

## 2. Despliegue en Google Cloud Platform (Manual / Bajo Autorización)

> **Nota:** No ejecutar estos comandos hasta contar con autorización explícita y proyecto GCP activo.

1. Aprovisionar recursos base (Artifact Registry, Cloud SQL, Secret Manager, Service Account):
   ```bash
   export PROJECT_ID="tu-proyecto-gcp"
   export DB_PASSWORD="tu-password-seguro"
   export JWT_SECRET="tu-jwt-secret"
   export WEBHOOK_TOKEN="tu-webhook-token"
   bash infra/gcp/setup-gcp.sh
   ```
2. Lanzar build y despliegue en Cloud Run:
   ```bash
   gcloud builds submit --config cloudbuild.yaml \
     --substitutions=_CLOUD_SQL_INSTANCE="${PROJECT_ID}:us-central1:carsystem-pg"
   ```
3. Para cargar los CSVs iniciales en Cloud SQL por única vez, ejecutar temporalmente con `AUTO_SEED=true` o correr `npm run seed` contra la instancia autorizada.
