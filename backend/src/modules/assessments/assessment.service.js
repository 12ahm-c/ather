async function runWithConcurrency(items, concurrency, workerFn) {
  const limit = Math.max(1, Number(concurrency) || 1);
  let cursor = 0;
  let firstError = null;

  async function worker() {
    while (true) {
      if (firstError) {
        return;
      }
      const index = cursor;
      cursor += 1;
      if (index >= items.length) {
        return;
      }
      try {
        await workerFn(items[index]);
      } catch (error) {
        if (!firstError) {
          firstError = error;
        }
        return;
      }
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);

  if (firstError) {
    throw firstError;
  }
}

export function createAssessmentService({
  assessmentGeneratorService,
  answerSimulatorService,
  assessmentGraderService,
  config,
  logger,
}) {
  return {
    async assessAllPairs(run, { concurrency = config?.worker?.concurrency ?? 2 } = {}) {
      const startedAt = Date.now();

      // Stage 4: Generate standardized comparable question blueprints (gated on completed simulations)
      await assessmentGeneratorService.generateAndPersistAssessments(run);

      const pairs = [];
      for (const explanationSnapshot of run.explanationSnapshots ?? []) {
        for (const learnerSnapshot of run.learnerSnapshots ?? []) {
          pairs.push({ explanationSnapshot, learnerSnapshot });
        }
      }

      // Stage 5 (Constrained Answer Simulation) -> Stage 6 (Standardized Rubric Grading) per pair
      await runWithConcurrency(pairs, concurrency, async ({ explanationSnapshot, learnerSnapshot }) => {
        await answerSimulatorService.simulatePairAnswers(run, explanationSnapshot, learnerSnapshot);
        await assessmentGraderService.gradePairAssessment(run, explanationSnapshot, learnerSnapshot);
      });

      logger?.info('assessment.all_pairs_completed', {
        runId: String(run._id),
        experimentId: String(run.experimentId),
        totalPairs: pairs.length,
        durationMs: Date.now() - startedAt,
      });

      return { totalPairs: pairs.length };
    },
  };
}
