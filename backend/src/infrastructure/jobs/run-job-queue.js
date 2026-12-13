/**
 * Vendor-neutral durable job dispatcher boundary (P3-DEC-04 / P4-DEC-02).
 * Persisted ExperimentRuns documents remain the durable source of truth;
 * production external queue vendors (e.g., Redis/BullMQ) remain swappable behind this boundary.
 */
export function createRunJobQueue({ logger, onEnqueue, processRun } = {}) {
  return {
    async enqueueRun({ runId, experimentId, runNumber, idempotencyKey, isRetry = false }) {
      const job = {
        runId: String(runId),
        experimentId: String(experimentId),
        runNumber,
        idempotencyKey: idempotencyKey ?? `${experimentId}:${runNumber}`,
        isRetry: Boolean(isRetry),
        enqueuedAt: new Date().toISOString(),
      };

      logger?.info('jobs.run_enqueued', job);

      if (typeof onEnqueue === 'function') {
        await onEnqueue(job);
      }

      if (typeof processRun === 'function') {
        // Dispatch asynchronously so HTTP 202 Accepted returns immediately without holding the request open
        setImmediate(() => {
          Promise.resolve(processRun(job.runId)).catch((error) => {
            logger?.error('jobs.async_dispatch_failed', {
              runId: job.runId,
              experimentId: job.experimentId,
              errorName: error?.name ?? 'Error',
            });
          });
        });
      }

      return job;
    },
  };
}
