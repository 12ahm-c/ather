const RUNNING_STATUSES = new Set(['Initializing', 'Simulating', 'Assessing', 'Analyzing']);

export function getExperimentDestination(experiment) {
  if ((RUNNING_STATUSES.has(experiment?.status) || experiment?.status === 'Failed') && experiment.latestRunId) {
    return `/runs/${experiment.latestRunId}`;
  }
  if (experiment?.latestCompletedRunId) {
    return `/runs/${experiment.latestCompletedRunId}/results`;
  }
  if (!experiment?.explanationCount) return `/experiments/${experiment.id}/edit`;
  if (!experiment?.selectedLearners?.length) return `/experiments/${experiment.id}/learners`;
  return `/experiments/${experiment.id}/review`;
}
