-- Migración incremental: búsqueda híbrida con similitud textual (pg_trgm) e índices GIN

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE INDEX IF NOT EXISTS idx_productos_trgm_sku ON productos USING GIN (sku gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_productos_trgm_producto ON productos USING GIN (producto gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_productos_trgm_marca ON productos USING GIN (marca gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_productos_trgm_ref ON productos USING GIN (COALESCE(referencia_fabricante, '') gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_productos_trgm_compat ON productos USING GIN (COALESCE(compatibilidad, '') gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_productos_trgm_espec ON productos USING GIN (COALESCE(especificacion, '') gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_productos_cat_marca ON productos (categoria, marca);
