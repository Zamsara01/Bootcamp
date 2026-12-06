-- Migración incremental: soporte de imágenes y estado activo en catálogo de productos

ALTER TABLE productos
  ADD COLUMN IF NOT EXISTS imagen_url TEXT,
  ADD COLUMN IF NOT EXISTS imagen_nombre_original TEXT,
  ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;
