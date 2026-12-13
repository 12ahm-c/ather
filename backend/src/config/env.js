import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required').optional(),
  AUTH_JWT_SECRET: z
    .string()
    .min(32, 'AUTH_JWT_SECRET must be at least 32 characters long')
    .optional(),
  AUTH_TOKEN_TTL: z.string().min(1).default('24h'),
  AUTH_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  AUTH_BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173'),
  PAGINATION_MAX_LIMIT: z.coerce.number().int().min(1).max(500).default(100),
  RATE_LIMIT_AUTH_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(30),
  RATE_LIMIT_RECOVERY_MAX: z.coerce.number().int().min(1).default(10),
});

export function loadConfig(source = process.env, { requireDb = true } = {}) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const data = parsed.data;

  if (requireDb && !data.MONGODB_URI) {
    throw new Error('Invalid environment configuration: MONGODB_URI is required');
  }

  if (!data.AUTH_JWT_SECRET) {
    if (data.NODE_ENV === 'test') {
      data.AUTH_JWT_SECRET = 'test-only-secret-at-least-32-characters-long-ather';
    } else {
      throw new Error(
        'Invalid environment configuration: AUTH_JWT_SECRET is required (minimum 32 characters)'
      );
    }
  }

  const allowedOrigins = data.FRONTEND_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Object.freeze({
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    mongodbUri: data.MONGODB_URI ?? '',
    auth: Object.freeze({
      jwtSecret: data.AUTH_JWT_SECRET,
      tokenTtl: data.AUTH_TOKEN_TTL,
      resetTokenTtlMinutes: data.AUTH_RESET_TOKEN_TTL_MINUTES,
      bcryptRounds: data.AUTH_BCRYPT_ROUNDS,
    }),
    cors: Object.freeze({
      allowedOrigins,
    }),
    pagination: Object.freeze({
      defaultPage: 1,
      defaultLimit: 20,
      maxLimit: data.PAGINATION_MAX_LIMIT,
    }),
    rateLimit: Object.freeze({
      authWindowMs: data.RATE_LIMIT_AUTH_WINDOW_MS,
      authMax: data.RATE_LIMIT_AUTH_MAX,
      recoveryMax: data.RATE_LIMIT_RECOVERY_MAX,
    }),
  });
}
