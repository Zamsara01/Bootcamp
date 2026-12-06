# ADR-001: Adopción de Node.js, Express.js, PostgreSQL y Docker para Carsystem 360

- **Estado:** Accepted
- **Fecha:** 2026-12-06
- **Relacionado con:** `insumo-01`, `insumo-04`, Spec 001, Spec 002, Spec 003, Spec 004

## Contexto

Los insumos iniciales (`insumo-01`, `insumo-02`) planteaban como ruta de referencia una hoja de cálculo (Google Sheets) con AppSheet y Make. Sin embargo, para garantizar persistencia transaccional, control de concurrencia sobre inventario (`stock_fisico >= cantidad_solicitada`), cumplimiento estricto de RBAC/auditoría (controles de `insumo-03`), paridad local/producción y despliegue reproducible en Google Cloud Platform, se requiere un backend propio con base de datos relacional.

## Decisión

Adoptar el siguiente stack tecnológico principal:
- **Backend y API REST:** Node.js con Express.js.
- **Frontend:** HTML, CSS y JavaScript vanilla servidos directamente por Express (sin frameworks SPA adicionales).
- **Base de datos:** PostgreSQL (separando `cotizaciones_historico` de las tablas operativas vivas, alineado al esquema real de `data/raw/*.csv`).
- **Contenerización:** Docker y Docker Compose para ejecutar exactamente la misma aplicación en local y en producción.

## Alternativas Evaluadas

1. **Google Sheets + AppSheet únicamente:** Descartada como núcleo único porque no garantiza bloqueo transaccional ante cotizaciones/cierres concurrentes ni facilita pruebas automatizadas reproducibles en local. Se mantiene la integración con Make + AppSheet mediante API/webhooks (Spec 003).
2. **SPA separada (React/Vite) + Backend:** Descartada por introducir complejidad innecesaria frente a las pantallas ligeras requeridas por rol.

## Consecuencias

- **Positivas:** Paridad total entre entorno local (Docker Compose) y GCP (Cloud Run + Cloud SQL); transacciones ACID para stock y auditoría; pruebas de integración reales.
- **Trade-offs:** Requiere mantener migraciones SQL y un seed idempotente para los 9 CSVs de `data/raw/`.
