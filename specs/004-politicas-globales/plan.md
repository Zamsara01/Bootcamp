# Implementation Plan: Spec 004 — Políticas Globales

**Branch**: `004-politicas-globales` | **Date**: 2026-12-06 | **Spec**: [spec.md](file:///opt/lampp/htdocs/bootcamp/specs/004-politicas-globales/spec.md)

## Technical Context

- **Language/Runtime**: Node.js 24 LTS + Express.js
- **Database**: PostgreSQL 16 (`pg`)
- **Security**: `bcryptjs` (hash de contraseñas), `jsonwebtoken` (JWT en cookie HttpOnly o Bearer), `helmet` (headers de seguridad), `cors` configurable
- **Testing**: `node:test` + `supertest` contra PostgreSQL real

## Architecture & Module Structure

- `src/config/env.js`: Carga y validación de variables de entorno (sin secretos por defecto en producción).
- `src/db/pool.js` y `src/db/migrate.js`: Pool PostgreSQL (soporte TCP y socket `/cloudsql/...`) y ejecutor de migraciones SQL ordenadas.
- `src/middlewares/auth.js`: Autenticación JWT + adjunta `req.user` (`id`, `correo`, `rol`).
- `src/middlewares/rbac.js`: `requireRole(...roles)` y sanitización de campos sensibles (`costo_promedio_cop`, margen) según rol.
- `src/middlewares/errorHandler.js`: Manejo centralizado de errores HTTP sin exponer stack traces en producción ni secretos en logs.
- `src/services/policyService.js`: Lectura/actualización de `configuracion_negocio` (`vigencia_dias=15`, `margen_minimo=0.20`, `regla_existencias='cantidad_solicitada'`) y `descuentos_tipo_cliente` (`0%` por defecto). Cálculo y validación de margen bruto y vigencia.
- `src/services/auditService.js`: Registro de mutaciones en `auditoria_cambios`.
- `src/routes/auth.routes.js` y `src/routes/policies.routes.js`: Login/logout/me, consulta y administración de políticas y auditoría (solo `gerencia`).

## Constitution Check

- Cumple Controles 1–8 de `insumo-03`, separación de secretos y trazabilidad completa.
