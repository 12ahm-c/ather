import { notFoundError, validationError } from '../../shared/errors/app-error.js';
import { isValidObjectId } from '../../shared/validation/object-id.js';
import { ExperimentModel } from './experiment.model.js';

/**
 * Reusable teacher ownership check per docs/api-contract.md §1.2.
 * Returns 404 NOT_FOUND for both non-existent and foreign-owned experiments
 * to avoid disclosing another teacher's records.
 */
export async function findOwnedExperimentOrThrow({ experimentId, userId }) {
  if (!isValidObjectId(experimentId)) {
    throw validationError({ experimentId: 'Invalid experiment identifier.' });
  }

  const experiment = await ExperimentModel.findOne({
    _id: experimentId,
    userId,
  }).lean();

  if (!experiment) {
    throw notFoundError('Experiment not found.');
  }

  return experiment;
}
