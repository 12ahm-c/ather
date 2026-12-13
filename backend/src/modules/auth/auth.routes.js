import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.validation.js';

export function createAuthRouter({
  authController,
  authenticate,
  authRateLimiter,
  recoveryRateLimiter,
}) {
  const router = Router();

  router.post(
    '/register',
    authRateLimiter,
    validateRequest({ body: registerSchema }),
    authController.register
  );

  router.post(
    '/login',
    authRateLimiter,
    validateRequest({ body: loginSchema }),
    authController.login
  );

  router.post('/logout', authenticate, authController.logout);
  router.get('/me', authenticate, authController.me);

  router.post(
    '/password/forgot',
    recoveryRateLimiter,
    validateRequest({ body: forgotPasswordSchema }),
    authController.forgotPassword
  );

  router.post(
    '/password/reset',
    recoveryRateLimiter,
    validateRequest({ body: resetPasswordSchema }),
    authController.resetPassword
  );

  return router;
}
