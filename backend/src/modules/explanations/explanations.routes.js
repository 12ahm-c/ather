import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import {
  explanationIdParamSchema,
  updateExplanationSchema,
} from './explanations.validation.js';

export function createExplanationsRouter({ explanationsController, authenticate }) {
  const router = Router();

  router.put(
    '/:explanationId',
    authenticate,
    validateRequest({ params: explanationIdParamSchema, body: updateExplanationSchema }),
    explanationsController.update
  );

  router.delete(
    '/:explanationId',
    authenticate,
    validateRequest({ params: explanationIdParamSchema }),
    explanationsController.remove
  );

  router.post(
    '/:explanationId/duplicate',
    authenticate,
    validateRequest({ params: explanationIdParamSchema }),
    explanationsController.duplicate
  );

  return router;
}
