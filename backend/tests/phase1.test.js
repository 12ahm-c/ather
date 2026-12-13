import fs from 'node:fs';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadConfig } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { createLogger, redactValue } from '../src/infrastructure/logging/logger.js';
import { UserModel } from '../src/modules/users/user.model.js';
import { AuthSessionModel } from '../src/modules/auth/auth-session.model.js';
import { PasswordResetTokenModel } from '../src/modules/auth/password-reset-token.model.js';
import { ExperimentModel } from '../src/modules/experiments/experiment.model.js';
import { findOwnedExperimentOrThrow } from '../src/modules/experiments/ownership.js';

let mongoServer;
let app;
let deliveredResets = [];
let logEntries = [];

function buildTeacherPayload(overrides = {}) {
  return {
    fullName: 'Dr. Layla Mansour',
    email: 'layla.mansour@example.test',
    password: 'StrongPassword123!',
    subject: 'Physics',
    specialization: 'Secondary Science Education',
    educationLevel: 'High School',
    ...overrides,
  };
}

function detectSystemMongod() {
  if (process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(process.env.MONGOMS_SYSTEM_BINARY)) {
    return process.env.MONGOMS_SYSTEM_BINARY;
  }
  const windowsCandidates = [
    'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
  ];
  for (const candidate of windowsCandidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

beforeAll(async () => {
  const systemBinary = detectSystemMongod();
  mongoServer = await MongoMemoryServer.create(
    systemBinary ? { binary: { systemBinary } } : undefined
  );
  await mongoose.connect(mongoServer.getUri());

  // Ensure indexes are built before tests assert uniqueness
  await Promise.all([
    UserModel.syncIndexes(),
    AuthSessionModel.syncIndexes(),
    PasswordResetTokenModel.syncIndexes(),
    ExperimentModel.syncIndexes(),
  ]);

  const config = loadConfig(
    {
      NODE_ENV: 'test',
      AUTH_JWT_SECRET: 'test-jwt-secret-must-be-at-least-32-characters-long',
      AUTH_BCRYPT_ROUNDS: '4',
      FRONTEND_ORIGIN: 'http://localhost:5173',
      RATE_LIMIT_AUTH_WINDOW_MS: '60000',
      RATE_LIMIT_AUTH_MAX: '50',
      RATE_LIMIT_RECOVERY_MAX: '50',
    },
    { requireDb: false }
  );

  const logger = createLogger({
    silent: false,
    sink: (entry) => logEntries.push(entry),
  });

  app = createApp({
    config,
    logger,
    recoveryDelivery: {
      async sendPasswordReset(payload) {
        deliveredResets.push(payload);
      },
    },
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  deliveredResets = [];
  logEntries = [];
  await Promise.all([
    UserModel.deleteMany({}),
    AuthSessionModel.deleteMany({}),
    PasswordResetTokenModel.deleteMany({}),
    ExperimentModel.deleteMany({}),
  ]);
});

describe('Phase 1 — Foundation, Config & Redaction', () => {
  it('returns minimal health status without leaking config', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { status: 'ok' },
      error: null,
      meta: null,
    });
  });

  it('rejects malformed JSON with VALIDATION_ERROR envelope', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken"');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('redacts sensitive fields and bearer tokens in logger', () => {
    const redacted = redactValue({
      password: 'plain',
      passwordHash: '$2a$12$hash',
      token: 'raw-reset-token',
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.secret',
      nested: { GROK_API_KEY: 'gsk_123', safe: 'ok' },
    });

    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.passwordHash).toBe('[REDACTED]');
    expect(redacted.token).toBe('[REDACTED]');
    expect(redacted.authorization).toBe('[REDACTED]');
    expect(redacted.nested.GROK_API_KEY).toBe('[REDACTED]');
    expect(redacted.nested.safe).toBe('ok');
  });

  it('validates required env config when requireDb is true', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' }, { requireDb: true })).toThrow(
      /MONGODB_URI/
    );
    expect(() =>
      loadConfig(
        { NODE_ENV: 'production', MONGODB_URI: 'mongodb://localhost/test' },
        { requireDb: true }
      )
    ).toThrow(/AUTH_JWT_SECRET/);
  });
});

describe('Phase 1 — Authentication & Password Hashing (P1-TEST-01, P1-TEST-02)', () => {
  it('registers a teacher (201), hashes password, omits hash from DTO, and does not auto-login', async () => {
    const payload = buildTeacherPayload({ email: '  Layla.Mansour@Example.Test  ' });
    const res = await request(app).post('/api/v1/auth/register').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.error).toBeNull();
    expect(res.body.meta).toBeNull();
    expect(res.body.data.credential).toBeUndefined();
    expect(res.body.data.user).toMatchObject({
      fullName: payload.fullName,
      email: 'layla.mansour@example.test',
      subject: payload.subject,
      specialization: payload.specialization,
      educationLevel: payload.educationLevel,
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.password).toBeUndefined();

    const stored = await UserModel.findOne({ email: 'layla.mansour@example.test' }).select(
      '+passwordHash'
    );
    expect(stored.passwordHash).toBeTruthy();
    expect(stored.passwordHash).not.toBe(payload.password);
    expect(stored.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects missing/invalid registration fields and unknown fields with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: '',
      email: 'not-an-email',
      password: 'short',
      extraField: 'not-allowed',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty('fullName');
    expect(res.body.error.fields).toHaveProperty('email');
    expect(res.body.error.fields).toHaveProperty('password');
    expect(res.body.error.fields).toHaveProperty('subject');
    expect(res.body.error.fields).toHaveProperty('extraField');
  });

  it('rejects duplicate email case-insensitively with 409 DUPLICATE_EMAIL', async () => {
    await request(app).post('/api/v1/auth/register').send(buildTeacherPayload());
    const dup = await request(app)
      .post('/api/v1/auth/register')
      .send(buildTeacherPayload({ email: 'LAYLA.MANSOUR@EXAMPLE.TEST' }));

    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('DUPLICATE_EMAIL');
  });

  it('logs in with valid credentials, serves /auth/me, and revokes credential on /auth/logout', async () => {
    const teacher = buildTeacherPayload();
    await request(app).post('/api/v1/auth/register').send(teacher);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: teacher.email,
      password: teacher.password,
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.credential).toBeTypeOf('string');
    expect(loginRes.body.data.user.email).toBe(teacher.email);

    const token = loginRes.body.data.credential;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe(teacher.email);
    expect(meRes.body.data.passwordHash).toBeUndefined();

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(204);
    expect(logoutRes.text).toBe('');

    const afterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterLogout.status).toBe(401);
    expect(afterLogout.body.error.code).toBe('CREDENTIAL_INVALID');
  });

  it('returns generic 401 INVALID_CREDENTIALS for unknown email or wrong password', async () => {
    const teacher = buildTeacherPayload();
    await request(app).post('/api/v1/auth/register').send(teacher);

    const wrongPass = await request(app).post('/api/v1/auth/login').send({
      email: teacher.email,
      password: 'WrongPassword999!',
    });
    const wrongEmail = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@example.test',
      password: teacher.password,
    });

    expect(wrongPass.status).toBe(401);
    expect(wrongEmail.status).toBe(401);
    expect(wrongPass.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPass.body.error.message).toBe(wrongEmail.body.error.message);
  });

  it('rejects missing or malformed Authorization headers properly', async () => {
    const missing = await request(app).get('/api/v1/auth/me');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('AUTH_REQUIRED');

    const malformed = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(malformed.status).toBe(401);
    expect(malformed.body.error.code).toBe('CREDENTIAL_INVALID');
  });

  it('protects password recovery privacy, enforces single-use token, and revokes old sessions', async () => {
    const teacher = buildTeacherPayload();
    await request(app).post('/api/v1/auth/register').send(teacher);

    const loginBefore = await request(app).post('/api/v1/auth/login').send({
      email: teacher.email,
      password: teacher.password,
    });
    const oldToken = loginBefore.body.data.credential;

    const forgotUnknown = await request(app)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'missing@example.test' });
    const forgotKnown = await request(app)
      .post('/api/v1/auth/password/forgot')
      .send({ email: teacher.email });

    expect(forgotUnknown.status).toBe(202);
    expect(forgotKnown.status).toBe(202);
    expect(forgotUnknown.body).toEqual(forgotKnown.body);
    expect(deliveredResets).toHaveLength(1);

    const rawResetToken = deliveredResets[0].token;
    const storedTokenDoc = await PasswordResetTokenModel.findOne({});
    expect(storedTokenDoc.tokenHash).not.toBe(rawResetToken);

    const resetRes = await request(app).post('/api/v1/auth/password/reset').send({
      token: rawResetToken,
      newPassword: 'BrandNewPassword456!',
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data).toEqual({ message: 'Password updated.' });

    // Reusing the same token must fail
    const reuseRes = await request(app).post('/api/v1/auth/password/reset').send({
      token: rawResetToken,
      newPassword: 'AnotherPassword789!',
    });
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('CREDENTIAL_INVALID');

    // Old active session was revoked by password reset
    const oldSessionRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);
    expect(oldSessionRes.status).toBe(401);
    expect(oldSessionRes.body.error.code).toBe('CREDENTIAL_INVALID');

    // Login works with the new password and fails with the old password
    const oldPassLogin = await request(app).post('/api/v1/auth/login').send({
      email: teacher.email,
      password: teacher.password,
    });
    expect(oldPassLogin.status).toBe(401);

    const newPassLogin = await request(app).post('/api/v1/auth/login').send({
      email: teacher.email,
      password: 'BrandNewPassword456!',
    });
    expect(newPassLogin.status).toBe(200);
  });

  it('enforces rate limiting with 429 RATE_LIMITED envelope', async () => {
    const strictConfig = loadConfig(
      {
        NODE_ENV: 'test',
        AUTH_JWT_SECRET: 'test-jwt-secret-must-be-at-least-32-characters-long',
        AUTH_BCRYPT_ROUNDS: '4',
        RATE_LIMIT_AUTH_WINDOW_MS: '60000',
        RATE_LIMIT_AUTH_MAX: '2',
        RATE_LIMIT_RECOVERY_MAX: '2',
      },
      { requireDb: false }
    );
    const strictApp = createApp({ config: strictConfig });

    await request(strictApp)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'a@example.test' });
    await request(strictApp)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'b@example.test' });
    const third = await request(strictApp)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'c@example.test' });

    expect(third.status).toBe(429);
    expect(third.body.success).toBe(false);
    expect(third.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('Phase 1 — Teacher Profile Endpoints (P1-TEST-01)', () => {
  it('reads and partially updates profile while rejecting email/password/unknown fields', async () => {
    const teacher = buildTeacherPayload();
    await request(app).post('/api/v1/auth/register').send(teacher);
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: teacher.email,
      password: teacher.password,
    });
    const token = loginRes.body.data.credential;

    const getRes = await request(app)
      .get('/api/v1/users/profile')
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.fullName).toBe(teacher.fullName);

    const putRes = await request(app)
      .put('/api/v1/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Prof. Layla Mansour',
        educationLevel: 'University',
      });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.fullName).toBe('Prof. Layla Mansour');
    expect(putRes.body.data.educationLevel).toBe('University');
    // Omitted fields preserved
    expect(putRes.body.data.subject).toBe(teacher.subject);
    expect(putRes.body.data.specialization).toBe(teacher.specialization);

    const forbiddenFieldRes = await request(app)
      .put('/api/v1/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        email: 'changed@example.test',
        password: 'NewPassword123!',
      });
    expect(forbiddenFieldRes.status).toBe(400);
    expect(forbiddenFieldRes.body.error.code).toBe('VALIDATION_ERROR');
    expect(forbiddenFieldRes.body.error.fields).toHaveProperty('email');
    expect(forbiddenFieldRes.body.error.fields).toHaveProperty('password');
  });
});

describe('Phase 1 — Dashboard Experiment List & Ownership Isolation (P1-TEST-03)', () => {
  async function registerAndLogin(overrides) {
    const payload = buildTeacherPayload(overrides);
    await request(app).post('/api/v1/auth/register').send(payload);
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: payload.email,
      password: payload.password,
    });
    return {
      user: loginRes.body.data.user,
      token: loginRes.body.data.credential,
    };
  }

  it('lists only the authenticated teacher experiments with filters, search, sorting, and pagination', async () => {
    const teacherA = await registerAndLogin({ email: 'teacher.a@example.test' });
    const teacherB = await registerAndLogin({ email: 'teacher.b@example.test' });

    // Synthetic test fixtures (clearly marked synthetic, not product catalogue content)
    await ExperimentModel.create([
      {
        userId: teacherA.user.id,
        title: 'Synthetic Optics Experiment',
        subject: 'Physics',
        educationLevel: 'High School',
        concept: 'Refraction',
        status: 'Completed',
        explanationCount: 2,
      },
      {
        userId: teacherA.user.id,
        title: 'Synthetic Algebra Draft',
        subject: 'Mathematics',
        educationLevel: 'Middle School',
        concept: 'Linear Equations',
        status: 'Draft',
        explanationCount: 1,
      },
      {
        userId: teacherB.user.id,
        title: 'Foreign Teacher Experiment',
        subject: 'Physics',
        educationLevel: 'High School',
        concept: 'Refraction',
        status: 'Completed',
        explanationCount: 3,
      },
    ]);

    const listA = await request(app)
      .get('/api/v1/experiments?page=1&limit=10&sortBy=updatedAt&sortOrder=desc')
      .set('Authorization', `Bearer ${teacherA.token}`);

    expect(listA.status).toBe(200);
    expect(listA.body.meta).toEqual({ page: 1, limit: 10, total: 2 });
    expect(listA.body.data.map((e) => e.title)).not.toContain('Foreign Teacher Experiment');

    const completedA = await request(app)
      .get('/api/v1/experiments?status=Completed&search=Refraction')
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(completedA.status).toBe(200);
    expect(completedA.body.meta.total).toBe(1);
    expect(completedA.body.data[0].title).toBe('Synthetic Optics Experiment');
  });

  it('enforces cross-user isolation via ownership helper returning 404 NOT_FOUND', async () => {
    const teacherA = await registerAndLogin({ email: 'owner.a@example.test' });
    const teacherB = await registerAndLogin({ email: 'owner.b@example.test' });

    const expB = await ExperimentModel.create({
      userId: teacherB.user.id,
      title: 'Private Experiment B',
      subject: 'Chemistry',
      educationLevel: 'High School',
      concept: 'Stoichiometry',
      status: 'Draft',
    });

    const owned = await findOwnedExperimentOrThrow({
      experimentId: String(expB._id),
      userId: teacherB.user.id,
    });
    expect(String(owned._id)).toBe(String(expB._id));

    await expect(
      findOwnedExperimentOrThrow({
        experimentId: String(expB._id),
        userId: teacherA.user.id,
      })
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });

    await expect(
      findOwnedExperimentOrThrow({
        experimentId: 'not-an-object-id',
        userId: teacherA.user.id,
      })
    ).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  });

  it('denies unauthenticated access to /users/profile and /experiments', async () => {
    const profileRes = await request(app).get('/api/v1/users/profile');
    const expRes = await request(app).get('/api/v1/experiments');

    expect(profileRes.status).toBe(401);
    expect(profileRes.body.error.code).toBe('AUTH_REQUIRED');
    expect(expRes.status).toBe(401);
    expect(expRes.body.error.code).toBe('AUTH_REQUIRED');
  });
});
