import { z } from 'zod';
import { isValidObjectId } from '../../shared/validation/object-id.js';

const objectIdString = z
  .string({ invalid_type_error: 'Identifier must be a string.' })
  .refine((val) => isValidObjectId(val), 'Invalid identifier format.');

export const runIdParamSchema = z
  .object({
    runId: objectIdString,
  })
  .strict();

// docs/api-contract.md §7.1: Request body must be empty; changes must first be saved to the experiment.
export const emptyRunStartBodySchema = z.object({}).strict();
