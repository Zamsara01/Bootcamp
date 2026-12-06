-- Migración inicial Carsystem 360 (Specs 001, 003, 004)

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Usuarios y RBAC (Spec 004 - Control 1 y 2)
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  correo TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('cliente', 'asesor', 'gerencia')),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Políticas globales configurables (Spec 004)
CREATE TABLE IF NOT EXISTS configuracion_negocio (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  actualizado_por TEXT NOT NULL DEFAULT 'sistema',
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS descuentos_tipo_cliente (
  tipo_cliente TEXT PRIMARY KEY,
  porcentaje_descuento NUMERIC(5,2) NOT NULL CHECK (porcentaje_descuento >= 0 AND porcentaje_descuento <= 100),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  actualizado_por TEXT NOT NULL DEFAULT 'sistema',
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auditoría inmutable (Spec 004 - Control 6)
CREATE TABLE IF NOT EXISTS auditoria_cambios (
  id BIGSERIAL PRIMARY KEY,
  usuario_correo TEXT NOT NULL,
  rol TEXT NOT NULL,
  entidad TEXT NOT NULL,
  entidad_id TEXT NOT NULL,
  accion TEXT NOT NULL,
  datos_anteriores JSONB,
  datos_nuevos JSONB,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_entidad ON auditoria_cambios(entidad, entidad_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria_cambios(creado_en DESC);

-- Catálogo e Inventario (Spec 001 - alineado a data/raw/productos.csv e inventario.csv)
CREATE TABLE IF NOT EXISTS productos (
  sku TEXT PRIMARY KEY,
  producto TEXT NOT NULL,
  categoria TEXT NOT NULL,
  precio_cop NUMERIC(12,2) NOT NULL CHECK (precio_cop >= 0),
  marca TEXT NOT NULL,
  referencia_fabricante TEXT,
  compatibilidad TEXT,
  especificacion TEXT,
  garantia_meses INTEGER NOT NULL DEFAULT 0,
  proveedor TEXT,
  actualizado_por TEXT NOT NULL DEFAULT 'seed',
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventario (
  sku TEXT PRIMARY KEY REFERENCES productos(sku) ON DELETE CASCADE,
  ubicacion TEXT,
  stock_registrado INTEGER NOT NULL DEFAULT 0,
  stock_fisico INTEGER NOT NULL DEFAULT 0 CHECK (stock_fisico >= 0),
  stock_minimo INTEGER NOT NULL DEFAULT 0,
  tiempo_reposicion_dias INTEGER NOT NULL DEFAULT 0,
  costo_promedio_cop NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (costo_promedio_cop >= 0),
  ultima_actualizacion_hoja DATE,
  fecha_conteo_fisico DATE,
  unidades_vendidas_jul_sep INTEGER NOT NULL DEFAULT 0,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Clientes (Spec 001 - alineado a data/raw/clientes.csv)
CREATE TABLE IF NOT EXISTS clientes (
  cliente_id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  segmento TEXT NOT NULL,
  canal_preferido TEXT,
  ciudad TEXT,
  zona TEXT,
  fecha_registro DATE,
  contacto TEXT,
  telefono TEXT,
  vehiculo_o_especialidad TEXT,
  condicion_pago TEXT,
  autoriza_tratamiento_datos BOOLEAN NOT NULL DEFAULT FALSE,
  correo TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Histórico separado de línea base (Spec 001 - data/raw/cotizaciones.csv)
CREATE TABLE IF NOT EXISTS cotizaciones_historico (
  cotizacion_id TEXT PRIMARY KEY,
  fecha DATE NOT NULL,
  cliente_id TEXT REFERENCES clientes(cliente_id),
  sku TEXT REFERENCES productos(sku),
  cantidad INTEGER NOT NULL,
  canal TEXT,
  horas_respuesta NUMERIC(8,2),
  estado TEXT NOT NULL,
  motivo_perdida TEXT
);

-- Cotizaciones operativas vivas (Spec 001 + Spec 003)
CREATE TABLE IF NOT EXISTS cotizaciones (
  id_cotizacion TEXT PRIMARY KEY,
  fecha_solicitud TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cliente_id TEXT REFERENCES clientes(cliente_id),
  cliente_nombre TEXT NOT NULL,
  cliente_correo TEXT NOT NULL,
  sku TEXT NOT NULL REFERENCES productos(sku),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  tipo_cliente TEXT NOT NULL,
  canal TEXT NOT NULL,
  autorizacion_ley_1581 BOOLEAN NOT NULL DEFAULT FALSE,
  autoriza_seguimiento BOOLEAN NOT NULL DEFAULT FALSE,
  tiene_existencias BOOLEAN NOT NULL,
  precio_cotizado NUMERIC(12,2),
  descuento_aplicado NUMERIC(5,2) NOT NULL DEFAULT 0,
  margen_calculado NUMERIC(6,4),
  vigencia_hasta DATE,
  hora_respuesta TIMESTAMPTZ,
  respondida_por TEXT CHECK (respondida_por IN ('automatica', 'asesor')),
  urgencia TEXT CHECK (urgencia IN ('Alta', 'Media', 'Baja')),
  borrador_ia TEXT,
  estado TEXT NOT NULL CHECK (estado IN ('Nueva', 'En bandeja', 'Respondida', 'Ganada', 'Perdida')),
  motivo_cierre TEXT,
  creado_por TEXT NOT NULL,
  modificado_por TEXT NOT NULL,
  modificado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cotizaciones_estado ON cotizaciones(estado);
CREATE INDEX IF NOT EXISTS idx_cotizaciones_cliente_correo ON cotizaciones(cliente_correo);

-- Ventas (data/raw/ventas.csv + cierres Ganada)
CREATE TABLE IF NOT EXISTS ventas (
  venta_id TEXT PRIMARY KEY,
  cotizacion_id TEXT,
  fecha DATE NOT NULL,
  cliente_id TEXT REFERENCES clientes(cliente_id),
  sku TEXT NOT NULL REFERENCES productos(sku),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  valor_cop NUMERIC(12,2) NOT NULL CHECK (valor_cop >= 0),
  origen TEXT NOT NULL DEFAULT 'operacion'
);

-- Tablas adicionales del expediente y Componente 8
CREATE TABLE IF NOT EXISTS campanas (
  campana_id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  canal TEXT,
  tipo TEXT,
  fecha_inicio DATE,
  fecha_fin DATE,
  objetivo_declarado TEXT,
  inversion_cop NUMERIC(12,2) DEFAULT 0,
  publicaciones INTEGER DEFAULT 0,
  alcance INTEGER DEFAULT 0,
  interacciones INTEGER DEFAULT 0,
  clics INTEGER DEFAULT 0,
  mensajes_recibidos_plataforma INTEGER DEFAULT 0,
  contactos_registrados INTEGER DEFAULT 0,
  cotizaciones_con_origen INTEGER DEFAULT 0,
  ventas_con_origen INTEGER DEFAULT 0,
  valor_ventas_con_origen_cop NUMERIC(12,2) DEFAULT 0,
  nota_medicion TEXT
);

CREATE TABLE IF NOT EXISTS interacciones (
  interaccion_id TEXT PRIMARY KEY,
  fecha DATE,
  hora_entrada TEXT,
  canal TEXT,
  cliente_id TEXT,
  origen_contacto TEXT,
  campana_id TEXT,
  asesor_id TEXT,
  motivo TEXT,
  cotizacion_id TEXT,
  sku_consultado TEXT,
  minutos_primera_respuesta INTEGER,
  minutos_envio_precio INTEGER,
  resultado TEXT
);

CREATE TABLE IF NOT EXISTS pqr (
  pqr_id TEXT PRIMARY KEY,
  fecha DATE,
  cliente_id TEXT,
  venta_id TEXT,
  cotizacion_id TEXT,
  sku TEXT,
  tipo TEXT,
  canal TEXT,
  descripcion TEXT,
  estado TEXT,
  dias_resolucion INTEGER,
  responsable TEXT
);

CREATE TABLE IF NOT EXISTS publicaciones (
  post_id TEXT PRIMARY KEY,
  fecha DATE,
  red TEXT,
  formato TEXT,
  tema TEXT,
  texto TEXT,
  campana_id TEXT,
  pagada TEXT,
  alcance INTEGER DEFAULT 0,
  me_gusta INTEGER DEFAULT 0,
  comentarios INTEGER DEFAULT 0,
  compartidos INTEGER DEFAULT 0,
  guardados INTEGER DEFAULT 0,
  interacciones INTEGER DEFAULT 0,
  clics_enlace INTEGER DEFAULT 0,
  mensajes_directos INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS base_conocimiento (
  id SERIAL PRIMARY KEY,
  categoria TEXT NOT NULL,
  pregunta TEXT NOT NULL,
  respuesta TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

-- Seguimiento automático y control de límite de 2 mensajes (Spec 003)
CREATE TABLE IF NOT EXISTS seguimiento (
  id_cotizacion TEXT PRIMARY KEY REFERENCES cotizaciones(id_cotizacion) ON DELETE CASCADE,
  autoriza_seguimiento BOOLEAN NOT NULL DEFAULT FALSE,
  baja BOOLEAN NOT NULL DEFAULT FALSE,
  mensajes_enviados INTEGER NOT NULL DEFAULT 0 CHECK (mensajes_enviados >= 0 AND mensajes_enviados <= 2),
  ultimo_envio TIMESTAMPTZ,
  tipo_ultimo_mensaje TEXT,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Idempotencia y registro de webhooks Make + AppSheet (Spec 003)
CREATE TABLE IF NOT EXISTS webhook_eventos (
  id BIGSERIAL PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  origen TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  payload JSONB NOT NULL,
  respuesta JSONB,
  estado TEXT NOT NULL DEFAULT 'procesado',
  procesado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
