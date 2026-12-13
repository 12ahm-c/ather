import { sendNoContent, sendSuccess } from '../../shared/http/response.js';

export function createAuthController(authService) {
  return {
    async register(req, res, next) {
      try {
        const result = await authService.register(req.validatedBody);
        return sendSuccess(res, { status: 201, data: result });
      } catch (error) {
        return next(error);
      }
    },

    async login(req, res, next) {
      try {
        const result = await authService.login(req.validatedBody);
        return sendSuccess(res, { status: 200, data: result });
      } catch (error) {
        return next(error);
      }
    },

    async logout(req, res, next) {
      try {
        await authService.logout({
          sessionId: req.authSessionId,
          userId: req.user.id,
        });
        return sendNoContent(res);
      } catch (error) {
        return next(error);
      }
    },

    async me(req, res, next) {
      try {
        return sendSuccess(res, { status: 200, data: req.user });
      } catch (error) {
        return next(error);
      }
    },

    async forgotPassword(req, res, next) {
      try {
        const result = await authService.requestPasswordRecovery(req.validatedBody);
        return sendSuccess(res, { status: 202, data: result });
      } catch (error) {
        return next(error);
      }
    },

    async resetPassword(req, res, next) {
      try {
        const result = await authService.resetPassword(req.validatedBody);
        return sendSuccess(res, { status: 200, data: result });
      } catch (error) {
        return next(error);
      }
    },
  };
}
