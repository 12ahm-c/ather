import { sendSuccess } from '../../shared/http/response.js';

export function createLearnersController(learnersService) {
  return {
    async list(req, res, next) {
      try {
        const { data, meta } = await learnersService.listActiveLearners(req.validatedQuery);
        return sendSuccess(res, { status: 200, data, meta });
      } catch (error) {
        return next(error);
      }
    },

    async getById(req, res, next) {
      try {
        const learner = await learnersService.getLearnerById(req.validatedParams.learnerId);
        return sendSuccess(res, { status: 200, data: learner });
      } catch (error) {
        return next(error);
      }
    },

    async suggestedGroup(req, res, next) {
      try {
        const result = await learnersService.getSuggestedGroup(req.validatedBody);
        return sendSuccess(res, { status: 200, data: result });
      } catch (error) {
        return next(error);
      }
    },
  };
}
