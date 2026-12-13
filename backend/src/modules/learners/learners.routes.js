import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import {
  createListLearnersQuerySchema,
  learnerIdParamSchema,
  suggestedGroupSchema,
} from './learners.validation.js';

export function createLearnersRouter({ learnersController, authenticate, paginationConfig }) {
  const router = Router();
  const listQuerySchema = createListLearnersQuerySchema(paginationConfig);

  router.get(
    '/',
    authenticate,
    validateRequest({ query: listQuerySchema }),
    learnersController.list
  );

  router.post(
    '/suggested-group',
    authenticate,
    validateRequest({ body: suggestedGroupSchema }),
    learnersController.suggestedGroup
  );

  router.get(
    '/:learnerId',
    authenticate,
    validateRequest({ params: learnerIdParamSchema }),
    learnersController.getById
  );

  return router;
}
