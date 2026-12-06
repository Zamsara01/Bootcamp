# Implementation Plan: Dashboard ejecutivo

**Branch**: `007-dashboard-ejecutivo` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

## Summary

Extender el tablero visual existente con filtros temporales, KPI ejecutivos y agregados PostgreSQL en una única respuesta RBAC. Se conserva la SPA, la estética Power BI ya iniciada y los módulos ajenos.

## Technical Context

JavaScript, Node.js >=20, Express, PostgreSQL 16, `node:test` y frontend modular nativo. No hay migraciones. Los cálculos se realizan en backend con consultas parametrizadas; asesor recibe métricas globales autorizadas y nunca costos, márgenes o cartera.

## Constitution Check

- PASS: conserva RBAC y reglas comerciales.
- PASS: no hay mutaciones desde la dashboard.
- PASS: datos reales, filtros validados y sin cálculos comerciales duplicados en cliente.

## Project Structure

```text
src/services/indicadoresService.js
src/controllers/indicadores.controller.js
public/js/modules.js
public/styles.css
tests/unit/indicadoresDashboard.test.js
Docs/Architecture/DASHBOARD.md
```

## Design

`GET /api/indicadores` acepta filtros predefinidos o rango validado y devuelve KPI, series de ventas, distribución de productos, estados de cotización, inventario y actividad en una respuesta. La interfaz reutiliza la estética actual, aplica el filtro a todos los datos temporales, etiqueta los acumulados y muestra vacíos útiles.
