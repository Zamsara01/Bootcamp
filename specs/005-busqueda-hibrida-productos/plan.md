# Implementation Plan: Buscador Híbrido de Productos

**Branch**: `005-busqueda-hibrida-productos` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

## Summary
Implementar un motor de búsqueda híbrida en PostgreSQL (`pg_trgm`, `unaccent`, índices GIN) y Node.js (`searchQueryService.js`) con diccionario externo de sinónimos y conceptos funcionales (`automotiveSynonyms.json`), preservando RBAC, filtros actuales, paginación y diseño visual del catálogo.

## Technical Context
- **Backend**: Node.js, Express, `pg` (`Producto.js`, `productoService.js`, `searchQueryService.js`).
- **Database**: PostgreSQL 16 con extensiones `pg_trgm` y `unaccent`, migración `004_busqueda_hibrida_pg_trgm.sql`.
- **Frontend**: Vanilla ES modules (`public/js/modules.js`) con resaltado insensible a tildes, badges de coincidencia (`Exacta`, `Parcial`, `Relacionado`), visualización de referencia del fabricante y paginación.

## Architecture Decisions
1. **Separación de diccionario**: `src/config/automotiveSynonyms.json` almacena `synonyms` y `functionalConcepts` para permitir ampliación sin tocar SQL ni lógica JS.
2. **Scoring híbrido en SQL + clasificación en servicio**: PostgreSQL filtra por umbral mínimo (`MIN_THRESHOLD`) y ordena por `relevancia_score DESC, p.sku ASC` con `LIMIT`/`OFFSET`, evitando cargar toda la tabla en memoria.
3. **Prioridad de consultas funcionales**: Cuando una consulta coincide con un patrón funcional (ej. `"pieza que enfria el motor"`), los tokens genéricos aislados (ej. `"motor"`) no deben promover el resultado a `parcial` ni superar a los componentes principales relacionados.
