const { env, validateEnv } = require('./config/env');
const { runMigrations } = require('./db/migrate');
const { seedDatabase } = require('./db/seed');
const { closePool } = require('./config/database');
const app = require('./app');

async function startServer() {
  validateEnv();

  if (process.env.AUTO_MIGRATE !== 'false') {
    await runMigrations();
  }
  if (process.env.AUTO_SEED === 'true') {
    await seedDatabase();
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(
      JSON.stringify({
        level: 'info',
        message: `Carsystem 360 escuchando en puerto ${env.port}`,
        env: env.nodeEnv,
      })
    );
  });

  const shutdown = async () => {
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('[server] Error fatal al iniciar:', err);
  process.exit(1);
});
