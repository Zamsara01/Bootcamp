# Tasks: Buscador Híbrido de Productos

- [x] T001 Crear migración `src/db/migrations/004_busqueda_hibrida_pg_trgm.sql` con `pg_trgm`, `unaccent` e índices GIN.
- [x] T002 Implementar diccionario extensible `src/config/automotiveSynonyms.json` con sinónimos y conceptos funcionales.
- [x] T003 Implementar `src/services/searchQueryService.js` con normalización, singularización, expansión y cálculo de relevancia (`SEARCH_WEIGHTS`).
- [x] T004 Integrar búsqueda híbrida parametrizada y paginada en `src/models/Producto.js`, `src/services/productoService.js` y `src/controllers/productos.controller.js`.
- [x] T005 Corregir clasificación de consultas funcionales en `searchQueryService.js` y mejorar resaltado insensible a tildes + referencia en `public/js/modules.js`.
- [x] T006 Completar suite de pruebas en `tests/unit/productSearch.test.js` y `tests/integration/api.test.js`.
- [x] T007 Actualizar documentación técnica en `Docs/Architecture/PRODUCT-SEARCH.md`.
