const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { env } = require('./config/env');
const { getPool } = require('./db/pool');
const { errorHandler } = require('./middlewares/errorHandler');

const authRoutes = require('./routes/auth.routes');
const policiesRoutes = require('./routes/policies.routes');
const productosRoutes = require('./routes/productos.routes');
const cotizacionesRoutes = require('./routes/cotizaciones.routes');
const clientesRoutes = require('./routes/clientes.routes');
const indicadoresRoutes = require('./routes/indicadores.routes');
const operacionesRoutes = require('./routes/operaciones.routes');
const integracionesRoutes = require('./routes/integraciones.routes');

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

// API REST
app.use('/api/auth', authRoutes);
app.use('/api/politicas', policiesRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/cotizaciones', cotizacionesRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/indicadores', indicadoresRoutes);
app.use('/api', operacionesRoutes);
app.use('/api', integracionesRoutes);

// Frontend estático HTML/CSS/JS (Spec 001)
app.use(express.static(path.join(__dirname, '../public')));

app.use(errorHandler);

module.exports = app;
