const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { env } = require('./config/env');
const { getPool } = require('./config/database');
const { errorHandler } = require('./middlewares/errorHandler');

const authRoutes = require('./routes/auth.routes');
const policiesRoutes = require('./routes/policies.routes');
const productosRoutes = require('./routes/productos.routes');
const inventarioRoutes = require('./routes/inventario.routes');
const clientesRoutes = require('./routes/clientes.routes');
const cotizacionesRoutes = require('./routes/cotizaciones.routes');
const ventasRoutes = require('./routes/ventas.routes');
const campanasRoutes = require('./routes/campanas.routes');
const interaccionesRoutes = require('./routes/interacciones.routes');
const pqrRoutes = require('./routes/pqr.routes');
const publicacionesRoutes = require('./routes/publicaciones.routes');
const seguimientoRoutes = require('./routes/seguimiento.routes');
const indicadoresRoutes = require('./routes/indicadores.routes');
const integracionesRoutes = require('./routes/integraciones.routes');
const iaAutopartesRoutes = require('./routes/iaAutopartes.routes');
const baseConocimientoRoutes = require('./routes/baseConocimiento.routes');

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Health & Readiness (Spec 002 - Cloud Run & Docker)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'carsystem-360', env: env.nodeEnv });
});

app.get('/ready', async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.query('SELECT 1');
    res.json({ status: 'ready', database: 'connected' });
  } catch (err) {
    next(err);
  }
});

// API REST (Arquitectura MVC)
app.use('/api/auth', authRoutes);
app.use('/api/politicas', policiesRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/cotizaciones', cotizacionesRoutes);
app.use('/api/ventas', ventasRoutes);
app.use('/api/campanas', campanasRoutes);
app.use('/api/interacciones', interaccionesRoutes);
app.use('/api/pqr', pqrRoutes);
app.use('/api/publicaciones', publicacionesRoutes);
app.use('/api/seguimiento', seguimientoRoutes);
app.use('/api/indicadores', indicadoresRoutes);
app.use('/api/ia/autopartes', iaAutopartesRoutes);
app.use('/api/base-conocimiento', baseConocimientoRoutes);
app.use('/api', integracionesRoutes);

// Views y archivos multimedia persistentes
app.use('/uploads', express.static(env.uploadDir));
app.use(express.static(path.join(__dirname, '../public')));

// 404 explícito para rutas /api/* inexistentes
app.use('/api', (req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Endpoint de API no encontrado' },
  });
});

// Fallback SPA para rutas amigables del frontend (/dashboard, /catalogo, /cotizaciones, etc.)
app.get('*', (req, res, next) => {
  if (path.extname(req.path)) {
    return res.status(404).end();
  }
  return res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.use(errorHandler);

module.exports = app;
