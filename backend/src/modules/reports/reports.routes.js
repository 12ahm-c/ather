import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import { runIdParamSchema } from '../runs/runs.validation.js';

export function createReportsRouter({ reportsController, authenticate }) {
  const router = Router();

  router.get(
    '/:runId',
    authenticate,
    validateRequest({ params: runIdParamSchema }),
    reportsController.getReport
  );

  return router;
}
