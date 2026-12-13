import os from 'node:os';
import { createAiProviderService } from '../../modules/ai-provider/ai-provider.service.js';
import { createConceptAnalysisService } from '../../modules/simulations/concept-analysis.service.js';
import { createBaselineInitializerService } from '../../modules/simulations/baseline-initializer.service.js';
import { createSimulationService } from '../../modules/simulations/simulation.service.js';
import { createAssessmentGeneratorService } from '../../modules/assessments/assessment-generator.service.js';
import { createAnswerSimulatorService } from '../../modules/assessments/answer-simulator.service.js';
import { createAssessmentGraderService } from '../../modules/assessments/assessment-grader.service.js';
import { createAssessmentService } from '../../modules/assessments/assessment.service.js';
import { createAnalysisService } from '../../modules/reports/analysis.service.js';
import { createRunOrchestrator } from '../../modules/runs/run-orchestrator.service.js';

export function buildRunProcessingRuntime({
  config,
  logger,
  aiProvider,
  aiAdapter,
  enableAssessment = true,
  enableAnalysis = true,
} = {}) {
  const providerService =
    aiProvider ??
    createAiProviderService({
      config,
      logger,
      adapter: aiAdapter,
    });

  const conceptAnalysisService = createConceptAnalysisService({
    aiProvider: providerService,
    config,
    logger,
  });

  const baselineInitializerService = createBaselineInitializerService({
    logger,
  });

  const simulationService = createSimulationService({
    aiProvider: providerService,
    config,
    logger,
  });

  const assessmentGeneratorService = createAssessmentGeneratorService({
    aiProvider: providerService,
    config,
    logger,
  });

  const answerSimulatorService = createAnswerSimulatorService({
    aiProvider: providerService,
    config,
    logger,
  });

  const assessmentGraderService = createAssessmentGraderService({
    aiProvider: providerService,
    config,
    logger,
  });

  const assessmentService = enableAssessment
    ? createAssessmentService({
        assessmentGeneratorService,
        answerSimulatorService,
        assessmentGraderService,
        config,
        logger,
      })
    : null;

  const analysisService =
    enableAssessment && enableAnalysis
      ? createAnalysisService({
          aiProvider: providerService,
          config,
          logger,
        })
      : null;

  const runOrchestrator = createRunOrchestrator({
    conceptAnalysisService,
    baselineInitializerService,
    simulationService,
    assessmentService,
    analysisService,
    config,
    logger,
  });

  return {
    aiProvider: providerService,
    conceptAnalysisService,
    baselineInitializerService,
    simulationService,
    assessmentGeneratorService,
    answerSimulatorService,
    assessmentGraderService,
    assessmentService,
    analysisService,
    runOrchestrator,
  };
}

export function createRunWorkerLoop({
  runOrchestrator,
  config,
  logger,
  workerId = `worker-${os.hostname()}-${process.pid}`,
} = {}) {
  const pollMs = config?.worker?.pollMs ?? 2000;
  let running = false;
  let timer = null;
  let currentWork = null;

  async function runOneCycle() {
    const claimedRunId = await runOrchestrator.claimNextEligibleRunId({ workerId });
    if (!claimedRunId) {
      return { claimed: false };
    }

    logger?.info('worker.run_claimed', { workerId, runId: claimedRunId });
    const outcome = await runOrchestrator.processRun(claimedRunId, {
      workerId,
      preAcquired: true,
    });
    return { claimed: true, runId: claimedRunId, outcome };
  }

  function scheduleNext() {
    if (!running) {
      return;
    }
    timer = setTimeout(async () => {
      if (!running) {
        return;
      }
      try {
        currentWork = runOneCycle();
        const result = await currentWork;
        currentWork = null;
        if (result.claimed && running) {
          setImmediate(scheduleNext);
          return;
        }
      } catch (error) {
        currentWork = null;
        logger?.error('worker.cycle_error', {
          workerId,
          errorName: error?.name ?? 'Error',
        });
      }
      scheduleNext();
    }, pollMs);
  }

  return {
    workerId,
    runOneCycle,
    start() {
      if (running) {
        return;
      }
      running = true;
      logger?.info('worker.started', {
        workerId,
        pollMs,
        concurrency: config?.worker?.concurrency ?? 2,
      });
      scheduleNext();
    },
    async stop() {
      running = false;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (currentWork) {
        await currentWork.catch(() => {});
      }
      logger?.info('worker.stopped', { workerId });
    },
  };
}
