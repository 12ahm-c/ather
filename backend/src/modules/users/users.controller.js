import { sendSuccess } from '../../shared/http/response.js';

export function createUsersController(usersService) {
  return {
    async getProfile(req, res, next) {
      try {
        const profile = await usersService.getProfile(req.user.id);
        return sendSuccess(res, { status: 200, data: profile });
      } catch (error) {
        return next(error);
      }
    },

    async updateProfile(req, res, next) {
      try {
        const profile = await usersService.updateProfile(req.user.id, req.validatedBody);
        return sendSuccess(res, { status: 200, data: profile });
      } catch (error) {
        return next(error);
      }
    },
  };
}
