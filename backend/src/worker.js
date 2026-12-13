import { loadConfig } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createLogger } from './infrastructure/logging/logger.js';
import {
  buildRunProcessingRuntime,
  createRunWorkerLoop,
} from './infrastructure/jobs/run-worker.js';

async function startWorker() {
  const config = loadConfig(process.env, { requireDb: true });
  const logger = createLogger();

  await connectDatabase(config.mongodbUri, logger);

  const { runOrchestrator } = buildRunProcessingRuntime({ config, logger });
  const workerLoop = createRunWorkerLoop({
    runOrchestrator,
    config,
    logger,
  });

  workerLoop.start();

  const shutdown = async (signal) => {
    logger.info('worker.shutting_down', { signal, workerId: workerLoop.workerId });
    await workerLoop.stop();
    await disconnectDatabase(logger);
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startWorker().catch((error) => {
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      event: 'worker.startup_failed',
      message: error?.message ?? 'Failed to start worker',
    })
  );
  process.exit(1);
});
