#!/usr/bin/env bash
set -euo pipefail

# Script de aprovisionamiento reproducible para GCP (NO se ejecuta automáticamente).
# Requiere: PROJECT_ID, REGION (default us-central1), DB_PASSWORD, JWT_SECRET, WEBHOOK_TOKEN.

: "${PROJECT_ID:?Define PROJECT_ID antes de ejecutar}"
REGION="${REGION:-us-central1}"
AR_REPO="${AR_REPO:-carsystem-repo}"
SQL_INSTANCE="${SQL_INSTANCE:-carsystem-pg}"
SERVICE_NAME="${SERVICE_NAME:-carsystem-360}"
RUNTIME_SA="${RUNTIME_SA:-carsystem-run-sa}"

echo ">>> Configurando proyecto GCP: $PROJECT_ID ($REGION)"
gcloud config set project "$PROJECT_ID"

gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  cloudbuild.googleapis.com

# 1. Artifact Registry
gcloud artifacts repositories create "$AR_REPO" \
  --repository-format=docker \
  --location="$REGION" \
  --description="Repositorio Docker Carsystem 360" || true

# 2. Cuenta de servicio de mínimo privilegio para Cloud Run
gcloud iam service-accounts create "$RUNTIME_SA" \
  --display-name="Carsystem 360 Cloud Run SA" || true

SA_EMAIL="${RUNTIME_SA}@${PROJECT_ID}.iam.gserviceaccount.com"
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/cloudsql.client"
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/secretmanager.secretAccessor"

# 3. Cloud SQL for PostgreSQL
gcloud sql instances create "$SQL_INSTANCE" \
  --database-version=POSTGRES_16 \
  --tier=db-f1-micro \
  --region="$REGION" || true

gcloud sql databases create carsystem --instance="$SQL_INSTANCE" || true

if [[ -n "${DB_PASSWORD:-}" ]]; then
  gcloud sql users create carsystem --instance="$SQL_INSTANCE" --password="$DB_PASSWORD" || true
  printf '%s' "$DB_PASSWORD" | gcloud secrets create carsystem-pg-password --data-file=- || \
    printf '%s' "$DB_PASSWORD" | gcloud secrets versions add carsystem-pg-password --data-file=-
fi

if [[ -n "${JWT_SECRET:-}" ]]; then
  printf '%s' "$JWT_SECRET" | gcloud secrets create carsystem-jwt-secret --data-file=- || \
    printf '%s' "$JWT_SECRET" | gcloud secrets versions add carsystem-jwt-secret --data-file=-
fi

if [[ -n "${WEBHOOK_TOKEN:-}" ]]; then
  printf '%s' "$WEBHOOK_TOKEN" | gcloud secrets create carsystem-webhook-token --data-file=- || \
    printf '%s' "$WEBHOOK_TOKEN" | gcloud secrets versions add carsystem-webhook-token --data-file=-
fi

echo ">>> Infraestructura base lista. Ejecuta Cloud Build con _CLOUD_SQL_INSTANCE=${PROJECT_ID}:${REGION}:${SQL_INSTANCE}"
