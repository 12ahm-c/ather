import { toSafeRunFailure } from '../../shared/errors/app-error.js';
import { ExperimentModel } from '../experiments/experiment.model.js';
import { ExperimentRunModel } from './experiment-run.model.js';

export function createRunOrchestrator({
  conceptAnalysisService,
  baselineInitializerService,
  simulationService,
  assessmentService = null,
  analysisService = null,
  config,
  logger,
}) {
  const leaseMs = config?.worker?.leaseMs ?? 120000;
  const concurrency = config?.worker?.concurrency ?? 2;
  const hasAssessmentStage = Boolean(assessmentService);
  const hasAnalysisStage = Boolean(hasAssessmentStage && analysisService);

  const eligibleStatuses = hasAnalysisStage
    ? ['Ready', 'Initializing', 'Simulating', 'Assessing', 'Analyzing']
    : hasAssessmentStage
      ? ['Ready', 'Initializing', 'Simulating', 'Assessing']
      : ['Ready', 'Initializing', 'Simulating'];
  const terminalCheckpointField = hasAnalysisStage
    ? 'stageCheckpoints.analyzingCompletedAt'
    : hasAssessmentStage
      ? 'stageCheckpoints.assessingCompletedAt'
      : 'stageCheckpoints.simulatingCompletedAt';

  async function syncExperimentStatus(experimentId, status, extraSet = {}) {
    await ExperimentModel.updateOne(
      { _id: experimentId },
      { $set: { status, ...extraSet } }
    );
  }

  async function acquireLease(runId, workerId) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + leaseMs);

    return ExperimentRunModel.findOneAndUpdate(
      {
        _id: runId,
        status: { $in: eligibleStatuses },
        [terminalCheckpointField]: null,
        $or: [
          { 'workerLease.expiresAt': null },
          { 'workerLease.expiresAt': { $lte: now } },
          { 'workerLease.workerId': workerId },
        ],
      },
      {
        $set: {
          'workerLease.workerId': workerId,
          'workerLease.lockedAt': now,
          'workerLease.expiresAt': expiresAt,
          'stageCheckpoints.lastAttemptAt': now,
          errorCode: null,
          errorDetails: null,
        },
        $inc: {
          'stageCheckpoints.attemptCount': 1,
        },
      },
      { new: true }
    ).lean();
  }

  async function releaseLease(runId) {
    await ExperimentRunModel.updateOne(
      { _id: runId },
      {
        $set: {
          'workerLease.workerId': null,
          'workerLease.lockedAt': null,
          'workerLease.expiresAt': null,
        },
      }
    );
  }

  async function refreshLease(runId, workerId) {
    const now = new Date();
    await ExperimentRunModel.updateOne(
      { _id: runId, 'workerLease.workerId': workerId },
      {
        $set: {
          'workerLease.expiresAt': new Date(now.getTime() + leaseMs),
        },
      }
    );
  }

  return {
    async claimNextEligibleRunId({ workerId = 'worker' } = {}) {
      const now = new Date();
      const candidate = await ExperimentRunModel.findOne({
        status: { $in: eligibleStatuses },
        [terminalCheckpointField]: null,
        $or: [
          { 'workerLease.expiresAt': null },
          { 'workerLease.expiresAt': { $lte: now } },
        ],
      })
        .sort({ startedAt: 1 })
        .select('_id')
        .lean();

      if (!candidate) {
        return null;
      }

      const leased = await acquireLease(candidate._id, workerId);
      return leased ? String(leased._id) : null;
    },

    async processRun(runId, { workerId = 'worker', preAcquired = false } = {}) {
      const startedAt = Date.now();
      const run = preAcquired
        ? await ExperimentRunModel.findById(runId).lean()
        : await acquireLease(runId, workerId);

      if (!run) {
        logger?.info('orchestrator.run_skipped_not_eligible', {
          runId: String(runId),
          workerId,
        });
        return { processed: false, status: 'skipped' };
      }

      if (hasAnalysisStage && run.stageCheckpoints?.analyzingCompletedAt) {
        await releaseLease(run._id);
        return { processed: false, status: 'already_completed' };
      }

      if (
        !hasAnalysisStage &&
        hasAssessmentStage &&
        run.stageCheckpoints?.assessingCompletedAt
      ) {
        await releaseLease(run._id);
        return { processed: false, status: 'already_assessed' };
      }

      if (!hasAssessmentStage && run.stageCheckpoints?.simulatingCompletedAt) {
        await releaseLease(run._id);
        return { processed: false, status: 'already_simulated' };
      }

      let currentStage = run.stageCheckpoints?.assessingCompletedAt
        ? 'Analyzing'
        : run.stageCheckpoints?.simulatingCompletedAt
          ? 'Assessing'
          : run.stageCheckpoints?.initializingCompletedAt
            ? 'Simulating'
            : 'Initializing';

      try {
        // --- Stage 1 & Stage 2: Initializing ---
        if (!run.stageCheckpoints?.initializingCompletedAt) {
          currentStage = 'Initializing';
          const initStartedAt = Date.now();

          await ExperimentRunModel.updateOne(
            { _id: run._id },
            {
              $set: {
                status: 'Initializing',
                currentStage: 'Initializing',
                'stageCheckpoints.failedStage': null,
              },
            }
          );
          await syncExperimentStatus(run.experimentId, 'Initializing');

          logger?.info('orchestrator.stage_started', {
            runId: String(run._id),
            experimentId: String(run.experimentId),
            stage: 'Initializing',
            workerId,
          });

          const conceptAnalysis =
            await conceptAnalysisService.analyzeRunConceptAndExplanations(run);
          run.conceptAnalysis = conceptAnalysis;

          await baselineInitializerService.initializeRunBaselines(run);

          await ExperimentRunModel.updateOne(
            { _id: run._id },
            {
              $set: {
                'stageCheckpoints.initializingCompletedAt': new Date(),
              },
            }
          );

          logger?.info('orchestrator.stage_completed', {
            runId: String(run._id),
            experimentId: String(run.experimentId),
            stage: 'Initializing',
            durationMs: Date.now() - initStartedAt,
            reusedAnalysisCache: Boolean(conceptAnalysis?.reusedFromCache),
          });
        }

        // --- Stage 3: Simulating ---
        let totalPairs =
          (run.explanationSnapshots?.length ?? 0) * (run.learnerSnapshots?.length ?? 0);

        if (!run.stageCheckpoints?.simulatingCompletedAt) {
          currentStage = 'Simulating';
          const simStartedAt = Date.now();
          await refreshLease(run._id, workerId);

          await ExperimentRunModel.updateOne(
            { _id: run._id },
            {
              $set: {
                status: 'Simulating',
                currentStage: 'Simulating',
                'stageCheckpoints.failedStage': null,
              },
            }
          );
          await syncExperimentStatus(run.experimentId, 'Simulating');

          logger?.info('orchestrator.stage_started', {
            runId: String(run._id),
            experimentId: String(run.experimentId),
            stage: 'Simulating',
            workerId,
          });

          const freshSimRun = await ExperimentRunModel.findById(run._id).lean();
          const simResult = await simulationService.simulateAllPairs(freshSimRun, {
            concurrency,
          });
          totalPairs = simResult.totalPairs;

          await ExperimentRunModel.updateOne(
            { _id: run._id },
            {
              $set: {
                status: 'Simulating',
                currentStage: 'Simulating',
                'stageCheckpoints.simulatingCompletedAt': new Date(),
                'stageCheckpoints.failedStage': null,
                errorCode: null,
                errorDetails: null,
              },
            }
          );

          logger?.info('orchestrator.stage_completed', {
            runId: String(run._id),
            experimentId: String(run.experimentId),
            stage: 'Simulating',
            totalPairs,
            stageDurationMs: Date.now() - simStartedAt,
          });
        }

        if (!hasAssessmentStage) {
          await releaseLease(run._id);
          return {
            processed: true,
            status: 'Simulating',
            simulatingCompleted: true,
            totalPairs,
          };
        }

        // --- Stages 4, 5 & 6: Assessing ---
        if (!run.stageCheckpoints?.assessingCompletedAt) {
          currentStage = 'Assessing';
          const assessStartedAt = Date.now();
          await refreshLease(run._id, workerId);

          await ExperimentRunModel.updateOne(
            { _id: run._id },
            {
              $set: {
                status: 'Assessing',
                currentStage: 'Assessing',
                'stageCheckpoints.failedStage': null,
              },
            }
          );
          await syncExperimentStatus(run.experimentId, 'Assessing');

          logger?.info('orchestrator.stage_started', {
            runId: String(run._id),
            experimentId: String(run.experimentId),
            stage: 'Assessing',
            workerId,
          });

          const freshAssessRun = await ExperimentRunModel.findById(run._id).lean();
          const assessResult = await assessmentService.assessAllPairs(freshAssessRun, {
            concurrency,
          });
          totalPairs = assessResult.totalPairs;

          await ExperimentRunModel.updateOne(
            { _id: run._id },
            {
              $set: {
                status: 'Assessing',
                currentStage: 'Assessing',
                'stageCheckpoints.assessingCompletedAt': new Date(),
                'stageCheckpoints.failedStage': null,
                errorCode: null,
                errorDetails: null,
              },
            }
          );

          logger?.info('orchestrator.stage_completed', {
            runId: String(run._id),
            experimentId: String(run.experimentId),
            stage: 'Assessing',
            totalPairs,
            stageDurationMs: Date.now() - assessStartedAt,
          });
        }

        if (!hasAnalysisStage) {
          await releaseLease(run._id);
          return {
            processed: true,
            status: 'Assessing',
            simulatingCompleted: true,
            assessingCompleted: true,
            totalPairs,
          };
        }

        // --- Stage 7: Analyzing -> Completed (Report persisted before marking Completed) ---
        currentStage = 'Analyzing';
        const analysisStartedAt = Date.now();
        await refreshLease(run._id, workerId);

        await ExperimentRunModel.updateOne(
          { _id: run._id },
          {
            $set: {
              status: 'Analyzing',
              currentStage: 'Analyzing',
              'stageCheckpoints.failedStage': null,
            },
          }
        );
        await syncExperimentStatus(run.experimentId, 'Analyzing');

        logger?.info('orchestrator.stage_started', {
          runId: String(run._id),
          experimentId: String(run.experimentId),
          stage: 'Analyzing',
          workerId,
        });

        const freshAnalysisRun = await ExperimentRunModel.findById(run._id).lean();
        await analysisService.analyzeAndPersistReport(freshAnalysisRun);

        const completedAt = new Date();
        await ExperimentRunModel.updateOne(
          { _id: run._id },
          {
            $set: {
              status: 'Completed',
              currentStage: 'Completed',
              completedAt,
              'stageCheckpoints.analyzingCompletedAt': completedAt,
              'stageCheckpoints.failedStage': null,
              errorCode: null,
              errorDetails: null,
              'workerLease.workerId': null,
              'workerLease.lockedAt': null,
              'workerLease.expiresAt': null,
            },
          }
        );
        await syncExperimentStatus(run.experimentId, 'Completed', {
          latestCompletedRunId: run._id,
        });

        logger?.info('orchestrator.run_completed', {
          runId: String(run._id),
          experimentId: String(run.experimentId),
          stageDurationMs: Date.now() - analysisStartedAt,
          totalDurationMs: Date.now() - startedAt,
          totalPairs,
        });

        return {
          processed: true,
          status: 'Completed',
          simulatingCompleted: true,
          assessingCompleted: true,
          analyzingCompleted: true,
          totalPairs,
        };
      } catch (error) {
        const safeFailure = toSafeRunFailure(error);

        await ExperimentRunModel.updateOne(
          { _id: run._id },
          {
            $set: {
              status: 'Failed',
              currentStage,
              errorCode: safeFailure.code,
              errorDetails: safeFailure.message,
              'stageCheckpoints.failedStage': currentStage,
              'workerLease.workerId': null,
              'workerLease.lockedAt': null,
              'workerLease.expiresAt': null,
            },
          }
        );
        await syncExperimentStatus(run.experimentId, 'Failed');

        logger?.error('orchestrator.run_failed', {
          runId: String(run._id),
          experimentId: String(run.experimentId),
          failedStage: currentStage,
          errorCode: safeFailure.code,
          durationMs: Date.now() - startedAt,
          workerId,
        });

        return {
          processed: true,
          status: 'Failed',
          failedStage: currentStage,
          errorCode: safeFailure.code,
        };
      }
    },
  };
}
