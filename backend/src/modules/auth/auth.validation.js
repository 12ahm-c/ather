import { z } from 'zod';

const requiredText = (label) =>
  z
    .string({
      required_error: `${label} is required.`,
      invalid_type_error: `${label} must be a string.`,
    })
    .trim()
    .min(1, `${label} is required.`)
    .max(200, `${label} must be at most 200 characters.`);

const emailField = z
  .string({
    required_error: 'Email is required.',
    invalid_type_error: 'Email must be a string.',
  })
  .trim()
  .min(1, 'Email is required.')
  .max(254, 'Email is too long.')
  .email('Must be a valid email address.')
  .transform((value) => value.toLowerCase());

const passwordField = z
  .string({
    required_error: 'Password is required.',
    invalid_type_error: 'Password must be a string.',
  })
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be at most 128 characters.');

export const registerSchema = z
  .object({
    fullName: requiredText('Full name'),
    email: emailField,
    password: passwordField,
    subject: requiredText('Subject').optional(),
    specialization: requiredText('Specialization').optional(),
    educationLevel: requiredText('Education level').optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailField,
    password: z
      .string({
        required_error: 'Password is required.',
        invalid_type_error: 'Password must be a string.',
      })
      .min(1, 'Password is required.')
      .max(128, 'Password must be at most 128 characters.'),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: emailField,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z
      .string({
        required_error: 'Recovery token is required.',
        invalid_type_error: 'Recovery token must be a string.',
      })
      .trim()
      .min(1, 'Recovery token is required.')
      .max(256, 'Recovery token is invalid.'),
    newPassword: passwordField,
  })
  .strict();
