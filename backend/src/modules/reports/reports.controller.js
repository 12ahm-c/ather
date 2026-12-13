import { sendSuccess } from '../../shared/http/response.js';

export function createReportsController(reportsService) {
  return {
    async getReport(req, res, next) {
      try {
        const report = await reportsService.getReportByRunId(
          req.user.id,
          req.validatedParams.runId
        );
        return sendSuccess(res, { status: 200, data: report });
      } catch (error) {
        return next(error);
      }
    },

    async getRunResults(req, res, next) {
      try {
        const results = await reportsService.getRunResultsByRunId(
          req.user.id,
          req.validatedParams.runId
        );
        return sendSuccess(res, { status: 200, data: results });
      } catch (error) {
        return next(error);
      }
    },
  };
}
