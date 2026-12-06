-- Migración incremental: registro de identificaciones de autopartes asistidas por IA

CREATE TABLE IF NOT EXISTS identificaciones_autopartes (
  id BIGSERIAL PRIMARY KEY,
  usuario_correo TEXT NOT NULL,
  rol TEXT NOT NULL,
  imagen_nombre_original TEXT,
  estado_identificacion TEXT NOT NULL CHECK (
    estado_identificacion IN ('confirmada', 'coincidencia_probable', 'incierta', 'no_reconocida')
  ),
  resultado_ia JSONB NOT NULL,
  coincidencias JSONB NOT NULL DEFAULT '[]'::jsonb,
  sku_confirmado TEXT REFERENCES productos(sku),
  confirmacion_usuario TEXT CHECK (confirmacion_usuario IN ('pendiente', 'confirmada', 'rechazada')) NOT NULL DEFAULT 'pendiente',
  confirmada_por TEXT,
  confirmada_en TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ident_autopartes_usuario ON identificaciones_autopartes(usuario_correo, creado_en DESC);
