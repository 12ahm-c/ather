import { Router } from 'express';
import { sendSuccess } from '../shared/http/response.js';
import { isDatabaseConnected } from '../config/database.js';
import { createAuthRouter } from '../modules/auth/auth.routes.js';
import { createUsersRouter } from '../modules/users/users.routes.js';
import { createExperimentsRouter } from '../modules/experiments/experiments.routes.js';
import { createExplanationsRouter } from '../modules/explanations/explanations.routes.js';

export function createApiRouter({
  authController,
  usersController,
  experimentsController,
  explanationsController,
  authenticate,
  authRateLimiter,
  recoveryRateLimiter,
  paginationConfig,
}) {
  const router = Router();

  // Minimal health check per docs/infra-plan.md §6 (exposes no internal config or secrets)
  router.get('/health', (_req, res) => {
    const dbReady = isDatabaseConnected();
    return sendSuccess(res, {
      status: dbReady ? 200 : 503,
      data: {
        status: dbReady ? 'ok' : 'degraded',
      },
    });
  });

  router.use(
    '/auth',
    createAuthRouter({
      authController,
      authenticate,
      authRateLimiter,
      recoveryRateLimiter,
    })
  );

  router.use(
    '/users',
    createUsersRouter({
      usersController,
      authenticate,
    })
  );

  router.use(
    '/experiments',
    createExperimentsRouter({
      experimentsController,
      explanationsController,
      authenticate,
      paginationConfig,
    })
  );

  router.use(
    '/explanations',
    createExplanationsRouter({
      explanationsController,
      authenticate,
    })
  );

  return router;
}
