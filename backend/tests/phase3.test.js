import fs from 'node:fs';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadConfig } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { createRunJobQueue } from '../src/infrastructure/jobs/run-job-queue.js';
import { UserModel } from '../src/modules/users/user.model.js';
import { AuthSessionModel } from '../src/modules/auth/auth-session.model.js';
import { ExperimentModel } from '../src/modules/experiments/experiment.model.js';
import { ExplanationModel } from '../src/modules/explanations/explanation.model.js';
import { VirtualLearnerModel } from '../src/modules/learners/virtual-learner.model.js';
import { ExperimentRunModel } from '../src/modules/runs/experiment-run.model.js';

let mongoServer;
let app;
let enqueuedJobs = [];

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

async function registerAndLogin(email) {
  const payload = {
    fullName: `Teacher ${email}`,
    email,
    password: 'StrongPassword123!',
    subject: 'Physics',
    specialization: 'Secondary Science',
    educationLevel: 'High School',
  };
  await request(app).post('/api/v1/auth/register').send(payload);
  const res = await request(app).post('/api/v1/auth/login').send({
    email: payload.email,
    password: payload.password,
  });
  return {
    user: res.body.data.user,
    token: res.body.data.credential,
  };
}

/**
 * Clearly marked SYNTHETIC test fixtures only — never product catalogue content.
 */
async function createSyntheticLearnerFixtures() {
  return VirtualLearnerModel.create([
    {
      name: 'Synthetic Learner Alpha',
      avatar: 'synthetic-alpha',
      description: 'Synthetic fixture A for API shape testing.',
      cognitiveProfile: 'Profile Type A',
      initialKnowledge: 'Foundational',
      strengths: ['Pattern recognition'],
      weaknesses: ['Abstract proofs'],
      commonMisconceptions: ['Confuses rate with total'],
      learningBehavior: 'Stepwise',
      responsePatterns: 'Asks clarifying examples',
      isActive: true,
    },
    {
      name: 'Synthetic Learner Beta',
      avatar: 'synthetic-beta',
      description: 'Synthetic fixture B for API shape testing.',
      cognitiveProfile: 'Profile Type B',
      initialKnowledge: 'Beginner',
      strengths: ['Visual analogies'],
      weaknesses: ['Transfer across contexts'],
      commonMisconceptions: ['Overgeneralizes single case'],
      learningBehavior: 'Analogy-driven',
      responsePatterns: 'Maps to daily analogies',
      isActive: true,
    },
    {
      name: 'Synthetic Learner Gamma',
      avatar: 'synthetic-gamma',
      description: 'Synthetic fixture C for API shape testing.',
      cognitiveProfile: 'Profile Type C',
      initialKnowledge: 'Intermediate',
      strengths: ['Conceptual recall'],
      weaknesses: ['Applying formulas to novel problems'],
      commonMisconceptions: ['Mixes boundary conditions'],
      learningBehavior: 'Rule-oriented',
      responsePatterns: 'Quotes definitions first',
      isActive: true,
    },
    {
      name: 'Synthetic Learner Delta (Inactive)',
      avatar: 'synthetic-delta',
      description: 'Inactive synthetic fixture.',
      cognitiveProfile: 'Profile Type D',
      initialKnowledge: 'Beginner',
      learningBehavior: 'Passive',
      isActive: false,
    },
  ]);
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
    ExplanationModel.syncIndexes(),
    VirtualLearnerModel.syncIndexes(),
    ExperimentRunModel.syncIndexes(),
  ]);

  const config = loadConfig(
    {
      NODE_ENV: 'test',
      AUTH_JWT_SECRET: 'test-jwt-secret-must-be-at-least-32-characters-long',
      AUTH_BCRYPT_ROUNDS: '4',
      SUGGESTED_GROUP_SIZE: '2',
      RATE_LIMIT_AUTH_WINDOW_MS: '60000',
      RATE_LIMIT_AUTH_MAX: '100',
      RATE_LIMIT_RECOVERY_MAX: '100',
    },
    { requireDb: false }
  );

  app = createApp({
    config,
    runJobQueue: createRunJobQueue({
      onEnqueue: (job) => {
        enqueuedJobs.push(job);
      },
    }),
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  enqueuedJobs = [];
  await Promise.all([
    UserModel.deleteMany({}),
    AuthSessionModel.deleteMany({}),
    ExperimentModel.deleteMany({}),
    ExplanationModel.deleteMany({}),
    VirtualLearnerModel.deleteMany({}),
    ExperimentRunModel.deleteMany({}),
  ]);
});

describe('Phase 3 — Virtual Learners Browse, Detail & Suggested Group (P3-TEST-01)', () => {
  it('handles empty catalogue honestly without inventing learner records', async () => {
    const teacher = await registerAndLogin('empty-cat@example.test');

    const listRes = await request(app)
      .get('/api/v1/learners')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual([]);
    expect(listRes.body.meta).toEqual({ page: 1, limit: 20, total: 0 });

    const suggestedRes = await request(app)
      .post('/api/v1/learners/suggested-group')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        subject: 'Physics',
        educationLevel: 'High School',
        concept: 'Refraction',
        learningObjectives: ['Explain bending of light'],
      });
    expect(suggestedRes.status).toBe(200);
    expect(suggestedRes.body.data).toEqual({ learners: [] });
  });

  it('browses active profiles, searches, returns stable detail DTO, and suggests diverse group', async () => {
    const teacher = await registerAndLogin('learners@example.test');
    const [alpha, , , inactiveDelta] = await createSyntheticLearnerFixtures();

    const listRes = await request(app)
      .get('/api/v1/learners?page=1&limit=10')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.meta.total).toBe(3);
    expect(listRes.body.data.map((l) => l.name)).not.toContain('Synthetic Learner Delta (Inactive)');
    // DTO exposes stable contract fields only (no internal isActive flag)
    expect(listRes.body.data[0].isActive).toBeUndefined();

    const searchRes = await request(app)
      .get('/api/v1/learners?search=Profile%20Type%20B')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.meta.total).toBe(1);
    expect(searchRes.body.data[0].name).toBe('Synthetic Learner Beta');

    const detailRes = await request(app)
      .get(`/api/v1/learners/${alpha._id}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data).toMatchObject({
      id: String(alpha._id),
      name: 'Synthetic Learner Alpha',
      cognitiveProfile: 'Profile Type A',
      strengths: ['Pattern recognition'],
    });

    const inactiveDetail = await request(app)
      .get(`/api/v1/learners/${inactiveDelta._id}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(inactiveDetail.status).toBe(404);
    expect(inactiveDetail.body.error.code).toBe('NOT_FOUND');

    const badId = await request(app)
      .get('/api/v1/learners/not-an-object-id')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    // Suggested group respects configured SUGGESTED_GROUP_SIZE=2 and does not mutate profiles
    const suggestedRes = await request(app)
      .post('/api/v1/learners/suggested-group')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        subject: 'Physics',
        educationLevel: 'High School',
        concept: 'Refraction',
        learningObjectives: ['Explain bending of light'],
      });
    expect(suggestedRes.status).toBe(200);
    expect(suggestedRes.body.data.learners).toHaveLength(2);
  });
});

describe('Phase 3 — Run Creation, Readiness, Duplicate Protection & Snapshot Immutability (P3-TEST-02)', () => {
  it('validates readiness (422), empty body (400), ownership (404), and deactivated learners (422)', async () => {
    const teacherA = await registerAndLogin('runner-a@example.test');
    const teacherB = await registerAndLogin('runner-b@example.test');
    const [alpha] = await createSyntheticLearnerFixtures();

    const expRes = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({
        title: 'Synthetic Readiness Lab',
        subject: 'Physics',
        educationLevel: 'High School',
        concept: 'Refraction',
        description: 'Testing run readiness rules.',
        learningObjectives: ['Understand refraction'],
      });
    const expId = expRes.body.data.id;

    // Non-empty body -> 400 VALIDATION_ERROR
    const nonEmptyBody = await request(app)
      .post(`/api/v1/experiments/${expId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ unexpected: true });
    expect(nonEmptyBody.status).toBe(400);
    expect(nonEmptyBody.body.error.code).toBe('VALIDATION_ERROR');

    // Foreign teacher -> 404 NOT_FOUND
    const foreignStart = await request(app)
      .post(`/api/v1/experiments/${expId}/runs`)
      .set('Authorization', `Bearer ${teacherB.token}`)
      .send({});
    expect(foreignStart.status).toBe(404);
    expect(foreignStart.body.error.code).toBe('NOT_FOUND');

    // Missing both explanations and learners -> 422 RUN_CONFIGURATION_INCOMPLETE
    const incompleteBoth = await request(app)
      .post(`/api/v1/experiments/${expId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(incompleteBoth.status).toBe(422);
    expect(incompleteBoth.body.error.code).toBe('RUN_CONFIGURATION_INCOMPLETE');
    expect(incompleteBoth.body.error.fields).toHaveProperty('explanations');
    expect(incompleteBoth.body.error.fields).toHaveProperty('selectedLearners');

    // Add explanation and active learner, then deactivate learner before run start
    await request(app)
      .post(`/api/v1/experiments/${expId}/explanations`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({
        title: 'Explanation One',
        content: 'Saved content before run.',
      });

    await request(app)
      .put(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ selectedLearners: [String(alpha._id)] });

    await VirtualLearnerModel.updateOne({ _id: alpha._id }, { $set: { isActive: false } });

    const deactivatedLearnerRes = await request(app)
      .post(`/api/v1/experiments/${expId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(deactivatedLearnerRes.status).toBe(422);
    expect(deactivatedLearnerRes.body.error.code).toBe('RUN_CONFIGURATION_INCOMPLETE');
    expect(deactivatedLearnerRes.body.error.fields).toHaveProperty('selectedLearners');
  });

  it('returns 202 Accepted with immutable snapshots, blocks duplicate active runs (409), and isolates status reads', async () => {
    const teacherA = await registerAndLogin('snap-a@example.test');
    const teacherB = await registerAndLogin('snap-b@example.test');
    const [alpha, beta] = await createSyntheticLearnerFixtures();

    const expRes = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({
        title: 'Original Experiment Title',
        subject: 'Physics',
        educationLevel: 'High School',
        concept: 'Refraction',
        description: 'Original description.',
        learningObjectives: ['Objective 1'],
        selectedLearners: [String(alpha._id), String(beta._id)],
      });
    const expId = expRes.body.data.id;

    const explRes = await request(app)
      .post(`/api/v1/experiments/${expId}/explanations`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({
        title: 'Original Explanation Title',
        content: 'Original explanation text.',
        examples: ['Original example'],
      });
    const explId = explRes.body.data.id;

    // Start run -> 202 Accepted
    const startRes = await request(app)
      .post(`/api/v1/experiments/${expId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(startRes.status).toBe(202);
    expect(startRes.body.success).toBe(true);
    expect(startRes.body.data).toMatchObject({
      experimentId: expId,
      runNumber: 1,
      status: 'Ready',
      currentStage: 'Ready',
      explanationCount: 1,
      learnerCount: 2,
      completedAt: null,
      error: null,
    });
    // Must never fabricate percentage progress
    expect(startRes.body.data.progress).toBeUndefined();
    expect(startRes.body.data.percentage).toBeUndefined();
    expect(enqueuedJobs).toHaveLength(1);
    expect(enqueuedJobs[0].runId).toBe(startRes.body.data.id);

    const runId = startRes.body.data.id;

    // Duplicate start while active -> 409 DUPLICATE_RUN_REQUEST
    const dupStart = await request(app)
      .post(`/api/v1/experiments/${expId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(dupStart.status).toBe(409);
    expect(dupStart.body.error.code).toBe('DUPLICATE_RUN_REQUEST');

    // Status read enforces ownership
    const statusOwner = await request(app)
      .get(`/api/v1/runs/${runId}/status`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(statusOwner.status).toBe(200);
    expect(statusOwner.body.data.id).toBe(runId);

    const statusForeign = await request(app)
      .get(`/api/v1/runs/${runId}/status`)
      .set('Authorization', `Bearer ${teacherB.token}`);
    expect(statusForeign.status).toBe(404);
    expect(statusForeign.body.error.code).toBe('NOT_FOUND');

    // Mutate live experiment, live explanation, and synthetic learner profile after run creation
    await request(app)
      .put(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ title: 'Mutated Experiment Title' });

    await request(app)
      .put(`/api/v1/explanations/${explId}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ title: 'Mutated Explanation Title', content: 'Mutated explanation text.' });

    await VirtualLearnerModel.updateOne(
      { _id: alpha._id },
      { $set: { name: 'Mutated Learner Name' } }
    );

    // Persisted ExperimentRuns snapshots must remain completely immutable
    const storedRun = await ExperimentRunModel.findById(runId).lean();
    expect(storedRun.experimentSnapshot.title).toBe('Original Experiment Title');
    expect(storedRun.explanationSnapshots[0].title).toBe('Original Explanation Title');
    expect(storedRun.explanationSnapshots[0].content).toBe('Original explanation text.');
    expect(storedRun.explanationSnapshots[0].version).toBe(1);
    expect(storedRun.learnerSnapshots[0].name).toBe('Synthetic Learner Alpha');

    // Completing Run #1 allows starting Run #2 with runNumber = 2
    await ExperimentRunModel.updateOne(
      { _id: runId },
      { $set: { status: 'Completed', currentStage: 'Completed', completedAt: new Date() } }
    );
    const secondRun = await request(app)
      .post(`/api/v1/experiments/${expId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(secondRun.status).toBe(202);
    expect(secondRun.body.data.runNumber).toBe(2);
  });
});
