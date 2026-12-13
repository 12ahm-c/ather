import { sendNoContent, sendSuccess } from '../../shared/http/response.js';

export function createExperimentsController(experimentsService) {
  return {
    async create(req, res, next) {
      try {
        const experiment = await experimentsService.createExperiment(
          req.user.id,
          req.validatedBody
        );
        return sendSuccess(res, { status: 201, data: experiment });
      } catch (error) {
        return next(error);
      }
    },

    async list(req, res, next) {
      try {
        const { data, meta } = await experimentsService.listOwnedExperiments(
          req.user.id,
          req.validatedQuery
        );
        return sendSuccess(res, { status: 200, data, meta });
      } catch (error) {
        return next(error);
      }
    },

    async getById(req, res, next) {
      try {
        const experiment = await experimentsService.getExperimentById(
          req.user.id,
          req.validatedParams.experimentId
        );
        return sendSuccess(res, { status: 200, data: experiment });
      } catch (error) {
        return next(error);
      }
    },

    async update(req, res, next) {
      try {
        const experiment = await experimentsService.updateExperiment(
          req.user.id,
          req.validatedParams.experimentId,
          req.validatedBody
        );
        return sendSuccess(res, { status: 200, data: experiment });
      } catch (error) {
        return next(error);
      }
    },

    async remove(req, res, next) {
      try {
        await experimentsService.deleteExperiment(
          req.user.id,
          req.validatedParams.experimentId
        );
        return sendNoContent(res);
      } catch (error) {
        return next(error);
      }
    },

    async copy(req, res, next) {
      try {
        const copied = await experimentsService.copyExperiment(
          req.user.id,
          req.validatedParams.experimentId
        );
        return sendSuccess(res, { status: 201, data: copied });
      } catch (error) {
        return next(error);
      }
    },
  };
}
