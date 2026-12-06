# Research: Ajustar módulos por rol

## Decision: ajustar la matriz de roles existente

**Rationale**: `NAV_ITEMS` en `public/app.js` define qué módulos se muestran en el menú lateral y `navigate()` filtra esa misma matriz antes de renderizar. Cambiar los roles de los siete accesos solicitados cubre menú, URL directa e historial sin duplicar lógica.

**Alternatives considered**:

- Ocultar botones solo en `buildSidebar()`: rechazado porque una URL directa seguiría resolviendo el módulo.
- Eliminar los renderizadores, APIs o datos: rechazado porque el alcance solicitado es cada dashboard, no la eliminación global de funcionalidades.

## Decision: mantener los controles de API actuales

**Rationale**: La petición limita la disponibilidad de la interfaz. Las rutas API existentes continúan protegidas por el RBAC del servidor y no se ven alteradas.

**Alternatives considered**:

- Cambiar la autorización de las APIs: rechazado porque ampliaría el alcance y podría afectar integraciones o usos no relacionados con el menú.
