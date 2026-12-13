import { Router } from 'express';
import { sendSuccess } from '../shared/http/response.js';
import { isDatabaseConnected } from '../config/database.js';
import { createAuthRouter } from '../modules/auth/auth.routes.js';
import { createUsersRouter } from '../modules/users/users.routes.js';
import { createExperimentsRouter } from '../modules/experiments/experiments.routes.js';
import { createExplanationsRouter } from '../modules/explanations/explanations.routes.js';
import { createLearnersRouter } from '../modules/learners/learners.routes.js';
import { createRunsRouter } from '../modules/runs/runs.routes.js';
import { createReportsRouter } from '../modules/reports/reports.routes.js';
import { createAiRouter } from '../modules/recommendations/recommendations.routes.js';

export function createApiRouter({
  authController,
  usersController,
  experimentsController,
  explanationsController,
  learnersController,
  runsController,
  reportsController,
  recommendationsController,
  authenticate,
  authRateLimiter,
  recoveryRateLimiter,
  aiRateLimiter,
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
      runsController,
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

  router.use(
    '/learners',
    createLearnersRouter({
      learnersController,
      authenticate,
      paginationConfig,
    })
  );

  router.use(
    '/runs',
    createRunsRouter({
      runsController,
      reportsController,
      authenticate,
    })
  );

  router.use(
    '/reports',
    createReportsRouter({
      reportsController,
      authenticate,
    })
  );

  router.use(
    '/ai',
    createAiRouter({
      recommendationsController,
      authenticate,
      aiRateLimiter,
    })
  );

  return router;
}
