import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createLogger } from './infrastructure/logging/logger.js';
import { requestContextMiddleware } from './middleware/request-context.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import { createAuthenticateMiddleware } from './middleware/authenticate.js';
import { createRecoveryDeliveryAdapter } from './modules/auth/recovery-delivery.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createAuthController } from './modules/auth/auth.controller.js';
import { createUsersService } from './modules/users/users.service.js';
import { createUsersController } from './modules/users/users.controller.js';
import { createExperimentsService } from './modules/experiments/experiments.service.js';
import { createExperimentsController } from './modules/experiments/experiments.controller.js';
import { createExplanationsService } from './modules/explanations/explanations.service.js';
import { createExplanationsController } from './modules/explanations/explanations.controller.js';
import { createApiRouter } from './routes/index.js';

export function createApp({ config, logger, recoveryDelivery } = {}) {
  const appLogger = logger ?? createLogger({ silent: config.nodeEnv === 'test' });
  const deliveryAdapter =
    recoveryDelivery ??
    createRecoveryDeliveryAdapter({
      logger: appLogger,
      nodeEnv: config.nodeEnv,
    });

  const authService = createAuthService({
    config,
    recoveryDelivery: deliveryAdapter,
    logger: appLogger,
  });
  const usersService = createUsersService();
  const experimentsService = createExperimentsService();
  const explanationsService = createExplanationsService();

  const authController = createAuthController(authService);
  const usersController = createUsersController(usersService);
  const experimentsController = createExperimentsController(experimentsService);
  const explanationsController = createExplanationsController(explanationsService);

  const authenticate = createAuthenticateMiddleware(authService);

  const authRateLimiter = createRateLimiter({
    windowMs: config.rateLimit.authWindowMs,
    max: config.rateLimit.authMax,
    logger: appLogger,
  });

  const recoveryRateLimiter = createRateLimiter({
    windowMs: config.rateLimit.authWindowMs,
    max: config.rateLimit.recoveryMax,
    logger: appLogger,
  });

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());

  const allowedOrigins = config.cors.allowedOrigins;
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    })
  );

  app.use(express.json({ limit: '256kb' }));
  app.use(requestContextMiddleware(appLogger));

  const apiRouter = createApiRouter({
    authController,
    usersController,
    experimentsController,
    explanationsController,
    authenticate,
    authRateLimiter,
    recoveryRateLimiter,
    paginationConfig: config.pagination,
  });

  app.use('/api/v1', apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler(appLogger));

  return app;
}
