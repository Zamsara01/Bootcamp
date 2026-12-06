# Buscador Híbrido de Productos — CarSystem 360

## 1. Funcionamiento Anterior

Anteriormente, [Producto.js](file:///opt/lampp/htdocs/bootcamp/src/models/Producto.js) ejecutaba únicamente un filtro `ILIKE '%q%'` sobre `sku`, `producto`, `marca` y `compatibilidad`, ordenado alfabéticamente por `sku`. Esto impedía encontrar repuestos cuando el usuario ingresaba errores ortográficos, palabras en distinto orden, referencias incompletas, sinónimos automotrices o descripciones funcionales, y no asignaba puntuación de relevancia ni clasificación de coincidencia.

## 2. Mecanismos de Similitud Implementados

El buscador híbrido combina cinco capas sin depender de Gemini en búsquedas convencionales:

1. **Coincidencia exacta:** SKU, `referencia_fabricante`, nombre (`producto`) y `marca` (normalizados sin tildes vía `unaccent` y `lower()`).
2. **Coincidencia parcial:** fragmentos de SKU/referencia/nombre y coincidencia simultánea de múltiples palabras en cualquier orden, tolerando variaciones de singular y plural en español e ignorando *stopwords*.
3. **Similitud textual (`pg_trgm`):** funciones `similarity()` y `word_similarity()` de PostgreSQL para tolerar errores ortográficos (p. ej. `amortigudor`, `alternadro`) y diferencias menores de escritura.
4. **Sinónimos automotrices ([automotiveSynonyms.json](file:///opt/lampp/htdocs/bootcamp/src/config/automotiveSynonyms.json)):** expansión extensible de términos equivalentes (`balatas` → `pastillas de freno`, `generador electrico` → `alternador`, `bomba de gasolina` → `bomba de combustible`, `acumulador` → `bateria`).
5. **Búsqueda semántica/funcional:** mapeo modular de frases funcionales (`pieza que enfria el motor` → `radiador`, `termostato`, `refrigeracion`) clasificadas explícitamente como `relacionada` para no mezclarse con coincidencias exactas.

## 3. Cálculo de Relevancia (`SEARCH_WEIGHTS`)

Definido en [searchQueryService.js](file:///opt/lampp/htdocs/bootcamp/src/services/searchQueryService.js) y aplicado de forma parametrizada en [Producto.js](file:///opt/lampp/htdocs/bootcamp/src/models/Producto.js):

| Criterio | Peso | Tipo en UI |
| :--- | :---: | :--- |
| SKU o referencia exacta | `+120` | `exacta` |
| Nombre exacto | `+100` | `exacta` |
| Marca exacta | `+85` | `exacta` |
| Todos los tokens en distinto orden (incl. singular/plural) | `+55` | `parcial` |
| Fragmento parcial en campos | `+35` | `parcial` |
| Similitud textual `pg_trgm` (`>= 0.22`) | hasta `+28` | `parcial` |
| Sinónimos / concepto funcional | `+18` c/u (máx. `+30`) | `relacionada` |

Los resultados con puntuación inferior al umbral mínimo (`MIN_THRESHOLD = 12`) se descartan para evitar ruido. Cuando una consulta coincide con un concepto funcional, los tokens genéricos aislados no promueven el resultado por encima de los componentes principales relacionados. La paginación se ejecuta en SQL (`LIMIT`/`OFFSET`) y las consultas mantienen compatibilidad total con los filtros (`marca`, `categoria`, `compatibilidad`) y el aislamiento RBAC (`sanitizeProductByRole`).

## 4. Índices y Cambios de Base de Datos

La migración [004_busqueda_hibrida_pg_trgm.sql](file:///opt/lampp/htdocs/bootcamp/src/db/migrations/004_busqueda_hibrida_pg_trgm.sql) habilita `pg_trgm` y `unaccent` y crea índices **GIN** (`gin_trgm_ops`) sobre `sku`, `producto`, `marca`, `referencia_fabricante`, `compatibilidad` y `especificacion`, además del índice compuesto `(categoria, marca)`.

**Evaluación GIN vs. GiST:** Se eligió **GIN** (`gin_trgm_ops`) sobre GiST porque el catálogo de repuestos tiene una tasa de lectura muy superior a la de escritura y GIN ofrece búsquedas por trigramas más rápidas en consultas `ILIKE` / `%` con menor latencia de lectura.

## 5. Interfaz de Usuario

En [modules.js](file:///opt/lampp/htdocs/bootcamp/public/js/modules.js) se mantuvo el diseño visual de CarSystem agregando:
- Ordenamiento por relevancia (`relevancia_score DESC`).
- Badges de tipo de coincidencia (`Exacta`, `Parcial`, `Relacionado`).
- Resaltado de términos coincidentes insensible a tildes (`highlightMatches`).
- Visualización de `referencia_fabricante`, marca, categoría, descripción e imagen.
- Mensaje guía cuando no existen resultados suficientemente relevantes.

## 6. Cómo Ampliar el Diccionario de Sinónimos

Edita [src/config/automotiveSynonyms.json](file:///opt/lampp/htdocs/bootcamp/src/config/automotiveSynonyms.json) sin modificar código JavaScript ni SQL:
- En `"synonyms"`: agrega `"termino": ["equivalente 1", "equivalente 2"]`.
- En `"functionalConcepts"`: agrega `{ "patterns": ["frase funcional"], "terms": ["repuesto relacionado"] }`.
