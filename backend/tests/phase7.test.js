import fs from 'node:fs';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadConfig } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { createLogger } from '../src/infrastructure/logging/logger.js';
import { UserModel } from '../src/modules/users/user.model.js';
import { AuthSessionModel } from '../src/modules/auth/auth-session.model.js';
import { ExperimentModel } from '../src/modules/experiments/experiment.model.js';

let mongoServer;
let baseConfig;
let app;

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

  await Promise.all([
    UserModel.syncIndexes(),
    AuthSessionModel.syncIndexes(),
    ExperimentModel.syncIndexes(),
  ]);

  baseConfig = loadConfig(
    {
      NODE_ENV: 'test',
      AI_PROVIDER_MODE: 'mock',
      TRUST_PROXY: 'true',
      AUTH_JWT_SECRET: 'test-secret-for-phase-7-hardening-and-security-audit-12345',
      AUTH_BCRYPT_ROUNDS: '4',
      RATE_LIMIT_AUTH_MAX: '500',
      RATE_LIMIT_AI_MAX: '500',
      RATE_LIMIT_API_MAX: '500',
    },
    { requireDb: false }
  );

  app = createApp({ config: baseConfig });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    UserModel.deleteMany({}),
    AuthSessionModel.deleteMany({}),
    ExperimentModel.deleteMany({}),
  ]);
});

describe('Phase 7 Backend — Security, Rate Limiting, DB Outage & Contract Hardening (P7-TEST-01)', () => {
  it('returns minimal safe payload on GET /api/v1/health with zero internal config leakage', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { status: 'ok' },
      error: null,
      meta: null,
    });
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('enforces 401 AUTH_REQUIRED across every protected route group and revokes access immediately after logout', async () => {
    const sampleId = new mongoose.Types.ObjectId().toString();
    const protectedRequests = [
      ['get', '/api/v1/auth/me'],
      ['get', '/api/v1/users/profile'],
      ['put', '/api/v1/users/profile'],
      ['get', '/api/v1/experiments'],
      ['post', '/api/v1/experiments'],
      ['get', `/api/v1/experiments/${sampleId}`],
      ['get', `/api/v1/experiments/${sampleId}/explanations`],
      ['get', '/api/v1/learners'],
      ['post', '/api/v1/learners/suggested-group'],
      ['post', `/api/v1/experiments/${sampleId}/runs`],
      ['get', `/api/v1/runs/${sampleId}/status`],
      ['post', `/api/v1/runs/${sampleId}/retry`],
      ['get', `/api/v1/runs/${sampleId}/results`],
      ['get', `/api/v1/reports/${sampleId}`],
      ['post', '/api/v1/ai/suggest-explanation'],
      ['post', '/api/v1/ai/improve-explanation'],
    ];

    for (const [method, path] of protectedRequests) {
      const res = await request(app)[method](path);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTH_REQUIRED');
    }

    // Register -> Login -> Logout -> verify revoked token fails with 401 CREDENTIAL_INVALID
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Hardening Teacher',
      email: 'harden@example.test',
      password: 'StrongPassword123!',
      subject: 'Physics',
      specialization: 'Optics',
      educationLevel: 'High School',
    });
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'harden@example.test',
      password: 'StrongPassword123!',
    });
    const token = loginRes.body.data.credential;

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(204);

    const revokedCheck = await request(app)
      .get('/api/v1/experiments')
      .set('Authorization', `Bearer ${token}`);
    expect(revokedCheck.status).toBe(401);
    expect(revokedCheck.body.error.code).toBe('CREDENTIAL_INVALID');
  });

  it('rejects malformed JSON and malformed ObjectIds with 400 VALIDATION_ERROR', async () => {
    const badJson = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('VALIDATION_ERROR');

    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Val Teacher',
      email: 'val@example.test',
      password: 'StrongPassword123!',
      subject: 'Math',
      specialization: 'Algebra',
      educationLevel: 'Middle School',
    });
    const token = (
      await request(app).post('/api/v1/auth/login').send({
        email: 'val@example.test',
        password: 'StrongPassword123!',
      })
    ).body.data.credential;

    const badId = await request(app)
      .get('/api/v1/reports/not-an-object-id')
      .set('Authorization', `Bearer ${token}`);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces general API rate limiting (429 RATE_LIMITED) while keeping /health accessible', async () => {
    const tightConfig = loadConfig(
      {
        NODE_ENV: 'test',
        AI_PROVIDER_MODE: 'mock',
        AUTH_JWT_SECRET: 'test-secret-for-phase-7-rate-limit-verification-123456789',
        RATE_LIMIT_API_MAX: '2',
        RATE_LIMIT_API_WINDOW_MS: '60000',
      },
      { requireDb: false }
    );
    const limitedApp = createApp({ config: tightConfig });

    // Two normal requests consume the limit
    await request(limitedApp).get('/api/v1/auth/me');
    await request(limitedApp).get('/api/v1/auth/me');

    // Third hits 429 RATE_LIMITED
    const limitedRes = await request(limitedApp).get('/api/v1/auth/me');
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.body.error.code).toBe('RATE_LIMITED');

    // /api/v1/health bypasses rate limiting for platform liveness probes
    const healthRes = await request(limitedApp).get('/api/v1/health');
    expect(healthRes.status).toBe(200);
  });

  it('maps database connectivity outage errors to safe 503 responses without leaking connection URIs or stack traces', () => {
    const logged = [];
    const logger = createLogger({ sink: (e) => logged.push(e) });
    const middleware = errorHandler(logger);

    const dbErr = Object.assign(
      new Error('Server selection timed out for mongodb+srv://admin:supersecret@cluster.mongodb.net/prod'),
      { name: 'MongooseServerSelectionError' }
    );

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    middleware(dbErr, { requestId: 'req-db-503', user: { id: 'u1' } }, res, () => {});

    expect(res.status).toHaveBeenCalledWith(503);
    const payload = res.json.mock.calls[0][0];
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('INTERNAL');
    expect(JSON.stringify(payload)).not.toContain('supersecret');
    expect(JSON.stringify(payload)).not.toContain('mongodb+srv');
    expect(JSON.stringify(logged)).not.toContain('supersecret');
  });
});
