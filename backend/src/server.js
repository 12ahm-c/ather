import { loadConfig } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createLogger } from './infrastructure/logging/logger.js';
import {
  buildRunProcessingRuntime,
  createRunWorkerLoop,
} from './infrastructure/jobs/run-worker.js';
import { createApp } from './app.js';

async function startServer() {
  const config = loadConfig(process.env, { requireDb: true });
  const logger = createLogger();

  await connectDatabase(config.mongodbUri, logger);

  let aiProvider;
  let workerLoop = null;
  if (config.worker.inlineEnabled) {
    const runtime = buildRunProcessingRuntime({ config, logger });
    aiProvider = runtime.aiProvider;
    workerLoop = createRunWorkerLoop({
      runOrchestrator: runtime.runOrchestrator,
      config,
      logger,
    });
  }

  const app = createApp({ config, logger, aiProvider });

  const host = '0.0.0.0';
  const server = app.listen(config.port, host, () => {
    logger.info('server.started', {
      nodeEnv: config.nodeEnv,
      host,
      port: config.port,
      inlineWorker: Boolean(workerLoop),
    });
    workerLoop?.start();
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info('server.shutting_down', { signal });
    const closeServer = new Promise((resolve) => server.close(resolve));
    await Promise.all([
      closeServer,
      workerLoop ? workerLoop.stop() : Promise.resolve(),
    ]);
    await disconnectDatabase(logger);
    process.exit(0);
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
