import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import { updateProfileSchema } from './users.validation.js';

export function createUsersRouter({ usersController, authenticate }) {
  const router = Router();

  router.get('/profile', authenticate, usersController.getProfile);
  router.put(
    '/profile',
    authenticate,
    validateRequest({ body: updateProfileSchema }),
    usersController.updateProfile
  );

  return router;
}
