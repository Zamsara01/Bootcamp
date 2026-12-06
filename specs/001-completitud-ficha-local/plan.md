# Implementation Plan: Spec 001 — Completitud y Ficha Local

**Branch**: `001-completitud-ficha-local` | **Date**: 2026-12-06 | **Spec**: [spec.md](file:///opt/lampp/htdocs/bootcamp/specs/001-completitud-ficha-local/spec.md)

## Technical Context

- **Backend**: Express.js (`src/routes/*`, `src/services/*`, `src/repositories/*`)
- **Database**: PostgreSQL 16 (migraciones `001_schema.sql`, seed idempotente `src/db/seed.js` leyendo los 9 CSVs reales de `data/raw/`)
- **Frontend**: HTML5, CSS3 y JS vanilla servido desde `public/` por Express (una vista única por pestañas/roles sin frameworks externos)

## Data & API Design

- **Seed idempotente**: Parsea `data/raw/*.csv` (con manejo de BOM UTF-8 y comillas RFC 4180), carga las 12 referencias en `productos` + `inventario`, asocia las fotografías reales de `public/assets/images/productos/` a sus SKUs (`imagen_url` cuando es `NULL`), clientes en `clientes`, los 96 registros en `cotizaciones_historico`, además de `ventas`, `campanas`, `interacciones`, `pqr`, `publicaciones` y `base_conocimiento` inicial.
- **Endpoints REST**:
  - `GET /api/productos` (filtros `marca`, `categoria`, `compatibilidad`, `q`) y `GET /api/productos/:sku` (ficha local, oculta `costo_promedio_cop` si rol != `gerencia`), `PATCH /api/productos/:sku/precio` (solo `gerencia`, valida margen mínimo y audita).
  - `GET/POST/PATCH /api/clientes` (gestión real de clientes).
  - `GET/POST /api/cotizaciones`, `PATCH /api/cotizaciones/:id/responder`, `POST /api/cotizaciones/:id/cerrar` (transacción `SELECT ... FOR UPDATE` sobre `inventario` al cerrar `Ganada`, exige `motivo_cierre`, verifica vigencia y margen).
  - `GET /api/indicadores` (calcula mediana de respuesta, tasa de cierre, % con canal, respuestas automáticas en `cotizaciones` vs línea base de `cotizaciones_historico`, y cartera para `gerencia`).
  - `GET /api/historico`, `GET /api/ventas`, `GET /api/campanas`, `GET /api/pqr`.
