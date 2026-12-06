# Tasks: Spec 001 — Completitud y Ficha Local

- [ ] T101 Crear migraciones SQL para `productos`, `inventario`, `clientes`, `cotizaciones_historico`, `cotizaciones`, `ventas`, `campanas`, `interacciones`, `pqr`, `publicaciones`, `base_conocimiento`
- [ ] T102 Implementar parser CSV e inicializador/seed idempotente desde `data/raw/*.csv`
- [ ] T103 Implementar `productoService` + rutas catálogo, ficha local y actualización de precios por `gerencia`
- [ ] T104 Implementar `cotizacionService` + rutas solicitud (completitud + Ley 1581 + Rama A/B), bandeja asesor y cierre transaccional con `SELECT ... FOR UPDATE`
- [ ] T105 Implementar rutas de `clientes`, `indicadores` (mediana con SQL `PERCENTILE_CONT(0.5)`), `historico`, `ventas`, `campanas`, `pqr`
- [ ] T106 Implementar frontend HTML/CSS/JS en `public/` (login por rol, catálogo, ficha local, solicitud, bandeja asesor, KPIs y panel gerencia de políticas)
- [ ] T107 Crear pruebas de integración contra PostgreSQL (completitud, Rama A/B, concurrencia de stock, cierre con motivo, indicadores)
- [x] T108 Organizar fotografías de autopartes de `public/assets/` en `public/assets/images/productos/` y vincularlas en `seed.js` (FR-008)
