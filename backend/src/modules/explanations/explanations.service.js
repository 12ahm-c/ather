import { invalidStateError, notFoundError } from '../../shared/errors/app-error.js';
import { buildPaginationMeta } from '../../shared/pagination/pagination.js';
import {
  ACTIVE_RUN_STATUSES,
  ExperimentModel,
  PRE_RUN_STATUSES,
} from '../experiments/experiment.model.js';
import { findOwnedExperimentOrThrow } from '../experiments/ownership.js';
import { ExplanationModel } from './explanation.model.js';
import { toExplanationDto } from './explanation.dto.js';

function arraysEqual(a = [], b = []) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function hasExplanationChanged(existing, updates) {
  if (updates.title !== undefined && updates.title !== existing.title) return true;
  if (updates.content !== undefined && updates.content !== existing.content) return true;
  if (
    updates.teachingMethod !== undefined &&
    updates.teachingMethod !== (existing.teachingMethod ?? '')
  ) {
    return true;
  }
  if (updates.sequence !== undefined && updates.sequence !== existing.sequence) return true;
  if (updates.examples !== undefined && !arraysEqual(updates.examples, existing.examples ?? [])) {
    return true;
  }
  if (
    updates.analogies !== undefined &&
    !arraysEqual(updates.analogies, existing.analogies ?? [])
  ) {
    return true;
  }
  return false;
}

async function syncExplanationCount(experimentId) {
  const count = await ExplanationModel.countDocuments({ experimentId });
  await ExperimentModel.updateOne({ _id: experimentId }, { $set: { explanationCount: count } });
  return count;
}

async function findOwnedExplanationOrThrow({ explanationId, userId }) {
  const explanation = await ExplanationModel.findById(explanationId).lean();
  if (!explanation) {
    throw notFoundError('Explanation not found.');
  }

  // Ownership always resolves through the parent experiment (returns 404 for foreign owners)
  const experiment = await findOwnedExperimentOrThrow({
    experimentId: String(explanation.experimentId),
    userId,
  });

  return { explanation, experiment };
}

export function createExplanationsService() {
  return {
    async createExplanation(userId, experimentId, payload) {
      const experiment = await findOwnedExperimentOrThrow({ experimentId, userId });

      if (ACTIVE_RUN_STATUSES.includes(experiment.status)) {
        throw invalidStateError(
          'Cannot add explanations while an experiment run is actively processing.'
        );
      }

      const currentCount = await ExplanationModel.countDocuments({
        experimentId: experiment._id,
      });

      const created = await ExplanationModel.create({
        experimentId: experiment._id,
        title: payload.title,
        content: payload.content,
        examples: payload.examples ?? [],
        analogies: payload.analogies ?? [],
        teachingMethod: payload.teachingMethod ?? '',
        sequence: payload.sequence !== undefined ? payload.sequence : currentCount,
        version: 1,
      });

      await syncExplanationCount(experiment._id);

      return toExplanationDto(created);
    },

    async listByExperiment(userId, experimentId, query) {
      const experiment = await findOwnedExperimentOrThrow({ experimentId, userId });

      const sortDirection = query.sortOrder === 'desc' ? -1 : 1;
      const sort =
        query.sortBy === 'sequence'
          ? { sequence: sortDirection, createdAt: 1, _id: 1 }
          : { createdAt: sortDirection, _id: sortDirection };

      const skip = (query.page - 1) * query.limit;

      const [items, total] = await Promise.all([
        ExplanationModel.find({ experimentId: experiment._id })
          .sort(sort)
          .skip(skip)
          .limit(query.limit)
          .lean(),
        ExplanationModel.countDocuments({ experimentId: experiment._id }),
      ]);

      return {
        data: items.map(toExplanationDto),
        meta: buildPaginationMeta({
          page: query.page,
          limit: query.limit,
          total,
        }),
      };
    },

    async updateExplanation(userId, explanationId, updates) {
      const { explanation, experiment } = await findOwnedExplanationOrThrow({
        explanationId,
        userId,
      });

      if (ACTIVE_RUN_STATUSES.includes(experiment.status)) {
        throw invalidStateError(
          'Cannot edit explanations while an experiment run is actively processing.'
        );
      }

      if (!hasExplanationChanged(explanation, updates)) {
        return toExplanationDto(explanation);
      }

      const allowedUpdates = {};
      for (const key of [
        'title',
        'content',
        'examples',
        'analogies',
        'teachingMethod',
        'sequence',
      ]) {
        if (updates[key] !== undefined) {
          allowedUpdates[key] = updates[key];
        }
      }

      const updated = await ExplanationModel.findByIdAndUpdate(
        explanation._id,
        {
          $set: allowedUpdates,
          $inc: { version: 1 },
        },
        { new: true, runValidators: true }
      ).lean();

      if (!updated) {
        throw notFoundError('Explanation not found.');
      }

      return toExplanationDto(updated);
    },

    async deleteExplanation(userId, explanationId) {
      const { explanation, experiment } = await findOwnedExplanationOrThrow({
        explanationId,
        userId,
      });

      // Pre-run deletion only per docs/api-contract.md §5.4 and docs/cahier_charge.md §5.12
      if (!PRE_RUN_STATUSES.includes(experiment.status) || experiment.lastRunAt !== null) {
        throw invalidStateError(
          'Cannot delete an explanation after the experiment has started.'
        );
      }

      await ExplanationModel.deleteOne({ _id: explanation._id });
      await syncExplanationCount(experiment._id);
    },

    async duplicateExplanation(userId, explanationId) {
      const { explanation, experiment } = await findOwnedExplanationOrThrow({
        explanationId,
        userId,
      });

      if (ACTIVE_RUN_STATUSES.includes(experiment.status)) {
        throw invalidStateError(
          'Cannot duplicate explanations while an experiment run is actively processing.'
        );
      }

      const currentCount = await ExplanationModel.countDocuments({
        experimentId: experiment._id,
      });

      const duplicated = await ExplanationModel.create({
        experimentId: experiment._id,
        title: `${explanation.title} (Copy)`,
        content: explanation.content,
        examples: [...(explanation.examples ?? [])],
        analogies: [...(explanation.analogies ?? [])],
        teachingMethod: explanation.teachingMethod ?? '',
        sequence: currentCount,
        version: 1,
      });

      await syncExplanationCount(experiment._id);

      return toExplanationDto(duplicated);
    },
  };
}
