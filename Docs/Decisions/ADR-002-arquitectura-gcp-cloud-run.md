# ADR-002: Arquitectura de Despliegue en Google Cloud Platform (GCP)

- **Estado:** Accepted
- **Fecha:** 2026-12-06
- **Relacionado con:** Spec 002, Spec 004, `insumo-03`

## Contexto

El proyecto debe quedar preparado para desplegarse en Google Cloud Platform mediante contenedores Docker, manteniendo los costes controlados, alta reproducibilidad y cumplimiento de los controles de seguridad de `insumo-03` (especialmente el Control 4: secretos fuera del código y de la interfaz).

## Decisión

Seleccionar la siguiente arquitectura GCP:
- **Cloud Run:** Ejecución del contenedor Node.js/Express con escalado a cero y HTTPS administrado.
- **Artifact Registry:** Repositorio privado de imágenes Docker.
- **Cloud SQL for PostgreSQL:** Base de datos relacional administrada compatible con el PostgreSQL local.
- **Secret Manager:** Almacenamiento seguro de `DATABASE_URL`, secretos de sesión/JWT, token de webhook de Make y credenciales sensibles.
- **Cloud Build:** Pipeline declarativo (`cloudbuild.yaml`) para construir, publicar en Artifact Registry y desplegar en Cloud Run.

Servicios excluidos inicialmente:
- **Cloud Storage:** No requerido en la fase inicial al no gestionar archivos binarios de usuario.
- **Cloud Logging / Cloud Monitoring:** Se aprovecha la integración nativa de `stdout`/`stderr` JSON de Cloud Run sin infraestructura adicional.

## Consecuencias

- **Positivas:** La misma imagen Docker corre en local (`docker-compose`) y en Cloud Run diferenciándose únicamente por variables de entorno y secretos inyectados.
- **Restricción operativa:** No se ejecutan despliegues reales ni se aprovisionan recursos facturables en GCP sin autorización explícita.
