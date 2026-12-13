import { z } from 'zod';
import { isValidObjectId } from '../../shared/validation/object-id.js';

const objectIdString = z
  .string({ invalid_type_error: 'Identifier must be a string.' })
  .refine((val) => isValidObjectId(val), 'Invalid identifier format.');

const trimmedNonEmpty = (max) =>
  z
    .string({ invalid_type_error: 'Value must be a string.' })
    .trim()
    .min(1, 'This field is required.')
    .max(max, `Must be at most ${max} characters.`);

export const suggestExplanationRequestSchema = z
  .object({
    experimentId: objectIdString,
    learningObjectives: z
      .array(trimmedNonEmpty(500))
      .min(1, 'At least one learning objective is required.')
      .max(20),
    instruction: z.string().trim().max(1000).optional(),
  })
  .strict();

export const improveExplanationRequestSchema = z
  .object({
    explanationId: objectIdString,
    instruction: z.string().trim().max(1000).optional(),
  })
  .strict();

export const explanationProposalOutputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(25000),
  examples: z.array(z.string().trim().min(1).max(2000)).max(20).default([]),
  analogies: z.array(z.string().trim().min(1).max(2000)).max(20).default([]),
});
