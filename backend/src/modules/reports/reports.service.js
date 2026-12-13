import { notFoundError, runNotCompleteError } from '../../shared/errors/app-error.js';
import { findOwnedExperimentOrThrow } from '../experiments/ownership.js';
import { ExperimentRunModel } from '../runs/experiment-run.model.js';
import { SimulationModel } from '../simulations/simulation.model.js';
import { AssessmentModel } from '../assessments/assessment.model.js';
import { ReportModel } from './report.model.js';
import { toCompletedResultsDto, toReportDto } from './report.dto.js';

export function createReportsService({ logger } = {}) {
  async function loadOwnedCompletedRunAndReport(userId, runId) {
    const run = await ExperimentRunModel.findById(runId).lean();
    if (!run) {
      throw notFoundError('Run not found.');
    }

    // Enforce ownership via parent experiment (404 NOT_FOUND for foreign teachers)
    await findOwnedExperimentOrThrow({
      experimentId: String(run.experimentId),
      userId,
    });

    if (run.status !== 'Completed') {
      throw runNotCompleteError();
    }

    const report = await ReportModel.findOne({ experimentRunId: run._id }).lean();
    if (!report) {
      throw runNotCompleteError();
    }

    return { run, report };
  }

  return {
    /**
     * GET /api/v1/reports/:runId — reads persisted Report strictly with ZERO AI calls.
     */
    async getReportByRunId(userId, runId) {
      const { run, report } = await loadOwnedCompletedRunAndReport(userId, runId);

      logger?.info('reports.read', {
        runId: String(run._id),
        experimentId: String(run.experimentId),
        userId: String(userId),
      });

      return toReportDto(report);
    },

    /**
     * GET /api/v1/runs/:runId/results — reads persisted detailed outcomes strictly with ZERO AI calls.
     */
    async getRunResultsByRunId(userId, runId) {
      const { run, report } = await loadOwnedCompletedRunAndReport(userId, runId);

      const [simulations, assessments] = await Promise.all([
        SimulationModel.find({ experimentRunId: run._id, status: 'Completed' }).lean(),
        AssessmentModel.find({ experimentRunId: run._id, status: 'Completed' }).lean(),
      ]);

      logger?.info('runs.results_read', {
        runId: String(run._id),
        experimentId: String(run.experimentId),
        userId: String(userId),
        simulationCount: simulations.length,
        assessmentCount: assessments.length,
      });

      return toCompletedResultsDto({ run, report, simulations, assessments });
    },
  };
}
