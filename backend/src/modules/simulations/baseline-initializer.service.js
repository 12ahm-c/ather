import { SimulationModel } from './simulation.model.js';

export function buildIndependentBaselineState(learnerSnapshot, initializedAt = new Date()) {
  return {
    learnerId: learnerSnapshot.learnerId,
    learnerName: learnerSnapshot.name,
    cognitiveProfile: learnerSnapshot.cognitiveProfile ?? '',
    initialKnowledge: learnerSnapshot.initialKnowledge ?? '',
    strengths: [...(learnerSnapshot.strengths ?? [])],
    weaknesses: [...(learnerSnapshot.weaknesses ?? [])],
    commonMisconceptions: [...(learnerSnapshot.commonMisconceptions ?? [])],
    learningBehavior: learnerSnapshot.learningBehavior ?? '',
    responsePatterns: learnerSnapshot.responsePatterns ?? '',
    baselineReset: true,
    priorExplanationExposure: false,
    initializedAt,
  };
}

export function createBaselineInitializerService({ logger } = {}) {
  return {
    /**
     * Stage 2: Create an independent reset baseline for every (explanation, learner) pair
     * without overwriting any already-persisted Completed simulation on retry.
     */
    async initializeRunBaselines(run) {
      const initializedAt = new Date();
      const explanations = run.explanationSnapshots ?? [];
      const learners = run.learnerSnapshots ?? [];
      const pairCount = explanations.length * learners.length;

      const ops = [];
      for (const explanation of explanations) {
        for (const learner of learners) {
          ops.push({
            updateOne: {
              filter: {
                experimentRunId: run._id,
                explanationId: explanation.explanationId,
                learnerId: learner.learnerId,
              },
              update: {
                $setOnInsert: {
                  experimentRunId: run._id,
                  explanationId: explanation.explanationId,
                  learnerId: learner.learnerId,
                  status: 'Pending',
                  initialState: buildIndependentBaselineState(learner, initializedAt),
                  learningProcess: [],
                  understoodConcepts: [],
                  misunderstoodConcepts: [],
                  misconceptions: [],
                  simulationOutput: null,
                  generationMetadata: null,
                  errorCode: null,
                  errorDetails: null,
                  startedAt: null,
                  completedAt: null,
                },
              },
              upsert: true,
            },
          });
        }
      }

      if (ops.length > 0) {
        await SimulationModel.bulkWrite(ops, { ordered: false });
      }

      logger?.info('simulation.stage2_baselines_initialized', {
        runId: String(run._id),
        experimentId: String(run.experimentId),
        pairCount,
      });

      return { pairCount };
    },
  };
}
