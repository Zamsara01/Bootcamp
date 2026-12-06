-- Migración incremental: contrarrespuesta del cliente sobre cotizaciones respondidas

ALTER TABLE cotizaciones
  ADD COLUMN IF NOT EXISTS contrarespuesta_cliente TEXT,
  ADD COLUMN IF NOT EXISTS fecha_contrarespuesta TIMESTAMPTZ;
