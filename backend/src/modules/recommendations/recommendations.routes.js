import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import {
  improveExplanationRequestSchema,
  suggestExplanationRequestSchema,
} from './recommendation.schemas.js';

export function createAiRouter({ recommendationsController, authenticate, aiRateLimiter }) {
  const router = Router();

  router.post(
    '/suggest-explanation',
    authenticate,
    aiRateLimiter,
    validateRequest({ body: suggestExplanationRequestSchema }),
    recommendationsController.suggestExplanation
  );

  router.post(
    '/improve-explanation',
    authenticate,
    aiRateLimiter,
    validateRequest({ body: improveExplanationRequestSchema }),
    recommendationsController.improveExplanation
  );

  return router;
}
