import { sendSuccess } from '../../shared/http/response.js';

export function createRecommendationsController(recommendationsService) {
  return {
    async suggestExplanation(req, res, next) {
      try {
        const result = await recommendationsService.suggestExplanation(
          req.user.id,
          req.validatedBody
        );
        return sendSuccess(res, { status: 200, data: result });
      } catch (error) {
        return next(error);
      }
    },

    async improveExplanation(req, res, next) {
      try {
        const result = await recommendationsService.improveExplanation(
          req.user.id,
          req.validatedBody
        );
        return sendSuccess(res, { status: 200, data: result });
      } catch (error) {
        return next(error);
      }
    },
  };
}
