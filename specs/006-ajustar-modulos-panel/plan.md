# Implementation Plan: Ajustar módulos por rol

**Branch**: `006-ajustar-modulos-panel` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

## Summary

Actualizar la matriz de roles de los módulos de la SPA para retirar los accesos solicitados de los paneles de gerencia y asesor. La navegación lateral y el manejo de URLs directas seguirán utilizando la misma matriz, sin modificar datos ni APIs.

## Technical Context

**Language/Version**: JavaScript con Node.js 20 o superior.

**Primary Dependencies**: Express para el servidor existente; JavaScript modular nativo para la SPA.

**Storage**: PostgreSQL 16 existente; sin cambios de persistencia.

**Testing**: Node.js test runner (`node --test`).

**Target Platform**: Navegadores web modernos servidos por la aplicación Express.

**Project Type**: Aplicación web monolítica con frontend estático y API REST.

**Performance Goals**: La construcción del menú y la redirección de una URL no autorizada se realizan durante la navegación normal, sin solicitudes adicionales.

**Constraints**: No eliminar módulos, rutas API, datos ni controles RBAC del servidor; conservar los módulos para los demás roles autorizados.

**Scale/Scope**: Una única matriz de 14 módulos en `public/app.js`; dos roles y siete asignaciones de módulo ajustadas.

## Constitution Check

- **SDD y trazabilidad**: PASS. FR-001 a FR-004 se trazan a tareas y pruebas de navegación.
- **Arquitectura y paridad**: PASS. No se modifica el stack ni la persistencia.
- **Integridad de datos**: PASS. No hay cambios de datos ni reglas comerciales.
- **Seguridad y RBAC**: PASS. El cambio restringe la navegación de interfaz y conserva los controles de autorización de la API existentes.
- **Pruebas y auditoría**: PASS. Se agrega una prueba automatizada para la matriz de visibilidad; no hay mutaciones auditables.

## Project Structure

### Documentation (this feature)

```text
specs/006-ajustar-modulos-panel/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── role-navigation.md
└── tasks.md
```

### Source Code (repository root)

```text
public/
└── app.js                    # Matriz de módulos y navegación de la SPA

tests/
└── unit/
    └── navigationRoles.test.js # Verificación de la matriz de roles
```

**Structure Decision**: Se mantiene la aplicación existente. `public/app.js` es el origen único de la visibilidad de módulos y de la alternativa ante URLs no permitidas; no se requiere cambio de backend.

## Complexity Tracking

No hay violaciones a la constitución ni complejidad adicional que justificar.
