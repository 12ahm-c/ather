import { z } from 'zod';

const profileTextField = (label) =>
  z
    .string({
      invalid_type_error: `${label} must be a string.`,
    })
    .trim()
    .min(1, `${label} cannot be empty.`)
    .max(200, `${label} must be at most 200 characters.`);

export const updateProfileSchema = z
  .object({
    fullName: profileTextField('Full name').optional(),
    subject: profileTextField('Subject').optional(),
    specialization: profileTextField('Specialization').optional(),
    educationLevel: profileTextField('Education level').optional(),
  })
  .strict();
