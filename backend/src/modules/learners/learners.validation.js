import { z } from 'zod';
import { isValidObjectId } from '../../shared/validation/object-id.js';

const objectIdString = z
  .string({ invalid_type_error: 'Identifier must be a string.' })
  .refine((val) => isValidObjectId(val), 'Invalid identifier format.');

const requiredShortText = (label) =>
  z
    .string({
      required_error: `${label} is required.`,
      invalid_type_error: `${label} must be a string.`,
    })
    .trim()
    .min(1, `${label} is required.`)
    .max(200, `${label} must be at most 200 characters.`);

export const learnerIdParamSchema = z
  .object({
    learnerId: objectIdString,
  })
  .strict();

export function createListLearnersQuerySchema({ defaultLimit = 20, maxLimit = 100 } = {}) {
  return z
    .object({
      page: z.coerce
        .number({ invalid_type_error: 'Page must be a positive integer.' })
        .int('Page must be a positive integer.')
        .min(1, 'Page must be at least 1.')
        .default(1),
      limit: z.coerce
        .number({ invalid_type_error: 'Limit must be a positive integer.' })
        .int('Limit must be a positive integer.')
        .min(1, 'Limit must be at least 1.')
        .max(maxLimit, `Limit must be at most ${maxLimit}.`)
        .default(defaultLimit),
      search: z.string().trim().min(1).max(200).optional(),
    })
    .strict();
}

export const suggestedGroupSchema = z
  .object({
    subject: requiredShortText('Subject'),
    educationLevel: requiredShortText('Education level'),
    concept: requiredShortText('Concept'),
    learningObjectives: z
      .array(
        z
          .string({ invalid_type_error: 'Learning objective must be a string.' })
          .trim()
          .min(1, 'Learning objective cannot be empty.')
          .max(500, 'Learning objective must be at most 500 characters.'),
        {
          required_error: 'At least one learning objective is required.',
          invalid_type_error: 'Learning objectives must be an array of strings.',
        }
      )
      .min(1, 'At least one learning objective is required.'),
  })
  .strict();
