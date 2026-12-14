import { loadConfig } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createLogger } from './infrastructure/logging/logger.js';
import { createApp } from './app.js';

async function startServer() {
  const config = loadConfig(process.env, { requireDb: true });
  const logger = createLogger();

  await connectDatabase(config.mongodbUri, logger);
  const app = createApp({ config, logger });

  const host = '0.0.0.0';
  const server = app.listen(config.port, host, () => {
    logger.info('server.started', {
      nodeEnv: config.nodeEnv,
      host,
      port: config.port,
    });
  });

  const shutdown = async (signal) => {
    logger.info('server.shutting_down', { signal });
    server.close(async () => {
      await disconnectDatabase(logger);
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      event: 'server.startup_failed',
      message: error?.message ?? 'Failed to start server',
    })
  );
  process.exit(1);
});
