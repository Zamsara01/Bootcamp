# Feature Specification: Buscador Híbrido de Productos

**Feature Branch**: `005-busqueda-hibrida-productos`  
**Created**: 2026-12-06  
**Status**: Validated  

## User Scenarios & Testing

### User Story 1 - Búsqueda exacta y parcial de repuestos (Priority: P1)
Como cliente, asesor o gerente de CarSystem, quiero buscar repuestos por SKU, referencia del fabricante (completa o parcial), nombre exacto o palabras en distinto orden, para encontrar el producto correcto con prioridad máxima para coincidencias exactas.

**Acceptance Scenarios**:
1. **Given** un catálogo con el producto `FR-101` ("Pastillas de freno delanteras", ref `FT-D1729`), **When** busco `FR-101` o `Pastillas de freno delanteras`, **Then** aparece en primer lugar con `tipo_coincidencia = 'exacta'`.
2. **Given** una búsqueda con referencia incompleta `D1729` o palabras reordenadas `freno ventilado disco`, **When** consulto `GET /api/productos?q=...`, **Then** retorna el producto correspondiente clasificado como `parcial`.

### User Story 2 - Similitud textual, sinónimos y búsqueda funcional (Priority: P1)
Como usuario que no conoce el nombre técnico exacto o comete errores ortográficos, quiero buscar con faltas de ortografía (`amortigudor`), sinónimos automotrices (`balatas`, `generador electrico`) o descripciones funcionales (`pieza que enfria el motor`), para obtener los repuestos pertinentes claramente diferenciados como `relacionada` o `parcial`.

**Acceptance Scenarios**:
1. **Given** una consulta con error ortográfico (`amortigudor`, `alternadro`), **When** ejecuto la búsqueda, **Then** PostgreSQL `pg_trgm` y la similitud textual retornan el repuesto correcto.
2. **Given** una consulta por sinónimo (`balatas`) o función (`pieza que enfria el motor`), **When** ejecuto la búsqueda, **Then** retorna los productos relacionados clasificados como `relacionada` sin superar a coincidencias exactas.
3. **Given** una consulta sin coincidencias relevantes (`zzzz_inexistente_999`), **When** ejecuto la búsqueda, **Then** retorna lista vacía y la UI muestra un mensaje útil sin ruido.

## Requirements

- **FR-001**: Combinar coincidencia exacta (SKU, referencia, nombre, marca), coincidencia parcial (tokens en cualquier orden, fragmentos), similitud textual (`pg_trgm`), sinónimos configurables y conceptos funcionales.
- **FR-002**: Mantener jerarquía de relevancia configurable (`SEARCH_WEIGHTS`) donde las coincidencias exactas siempre superen a parciales y relacionadas.
- **FR-003**: Extender sinónimos sin modificar la lógica principal mediante `src/config/automotiveSynonyms.json`.
- **FR-004**: Mantener compatibilidad con filtros (`marca`, `categoria`, `compatibilidad`), paginación (`limit`, `offset`) y RBAC (`sanitizeProductByRole`).
- **FR-005**: No depender de llamadas a Gemini para búsquedas convencionales.
