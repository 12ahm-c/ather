import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import { emptyRunStartBodySchema, runIdParamSchema } from './runs.validation.js';

export function createRunsRouter({ runsController, reportsController, authenticate }) {
  const router = Router();

  router.get(
    '/:runId/status',
    authenticate,
    validateRequest({ params: runIdParamSchema }),
    runsController.getStatus
  );

  router.post(
    '/:runId/retry',
    authenticate,
    validateRequest({ params: runIdParamSchema, body: emptyRunStartBodySchema }),
    runsController.retryRun
  );

  if (reportsController) {
    router.get(
      '/:runId/results',
      authenticate,
      validateRequest({ params: runIdParamSchema }),
      reportsController.getRunResults
    );
  }

  return router;
}
