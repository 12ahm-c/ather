import fs from 'node:fs';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadConfig } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { UserModel } from '../src/modules/users/user.model.js';
import { AuthSessionModel } from '../src/modules/auth/auth-session.model.js';
import { ExperimentModel } from '../src/modules/experiments/experiment.model.js';
import { ExplanationModel } from '../src/modules/explanations/explanation.model.js';
import { VirtualLearnerModel } from '../src/modules/learners/virtual-learner.model.js';

let mongoServer;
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

function buildExperimentPayload(overrides = {}) {
  return {
    title: 'Synthetic Wave Refraction Lab',
    subject: 'Physics',
    educationLevel: 'High School',
    concept: 'Light Refraction',
    description: 'Compare visual vs formal explanations of refraction across media.',
    learningObjectives: [
      'Explain why light bends when entering a denser medium.',
      'Apply Snell law conceptually to new materials.',
    ],
    prerequisites: ['Basic angle measurement'],
    selectedLearners: [],
    ...overrides,
  };
}

function buildExplanationPayload(overrides = {}) {
  return {
    title: 'Analogy-First Explanation',
    content: 'Imagine a marching band crossing obliquely from pavement into mud.',
    examples: ['Straw appearing bent in a glass of water'],
    analogies: ['Marching band slowing down on one side'],
    teachingMethod: 'Analogy-guided discovery',
    sequence: 0,
    ...overrides,
  };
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
  ]);

  const config = loadConfig(
    {
      NODE_ENV: 'test',
      AUTH_JWT_SECRET: 'test-jwt-secret-must-be-at-least-32-characters-long',
      AUTH_BCRYPT_ROUNDS: '4',
      FRONTEND_ORIGIN: 'http://localhost:5173',
      RATE_LIMIT_AUTH_WINDOW_MS: '60000',
      RATE_LIMIT_AUTH_MAX: '100',
      RATE_LIMIT_RECOVERY_MAX: '100',
    },
    { requireDb: false }
  );

  app = createApp({ config });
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
    ExplanationModel.deleteMany({}),
    VirtualLearnerModel.deleteMany({}),
  ]);
});

describe('Phase 2 — Experiment CRUD, Ownership, Deletion Policy & Copy (P2-TEST-01)', () => {
  it('creates an owned Draft experiment (201) and validates required/unknown fields and learner IDs', async () => {
    const teacher = await registerAndLogin('author1@example.test');

    const badRes = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        title: '',
        learningObjectives: [],
        unknownField: 'nope',
      });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
    expect(badRes.body.error.fields).toHaveProperty('title');
    expect(badRes.body.error.fields).toHaveProperty('learningObjectives');
    expect(badRes.body.error.fields).toHaveProperty('unknownField');

    // Unavailable learner ID returns 404 NOT_FOUND per api-contract.md §4.1
    const missingLearnerId = new mongoose.Types.ObjectId().toString();
    const missingLearnerRes = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send(buildExperimentPayload({ selectedLearners: [missingLearnerId] }));
    expect(missingLearnerRes.status).toBe(404);
    expect(missingLearnerRes.body.error.code).toBe('NOT_FOUND');

    // Valid active synthetic learner fixture succeeds
    const syntheticLearner = await VirtualLearnerModel.create({
      name: 'Synthetic Test Profile',
      isActive: true,
    });

    const createRes = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send(
        buildExperimentPayload({
          selectedLearners: [String(syntheticLearner._id), String(syntheticLearner._id)],
        })
      );

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data).toMatchObject({
      title: 'Synthetic Wave Refraction Lab',
      status: 'Draft',
      explanationCount: 0,
      lastRunAt: null,
      selectedLearners: [String(syntheticLearner._id)],
    });
  });

  it('reads and partially updates owned experiments, enforces 404 on foreign IDs and 409 on active run', async () => {
    const teacherA = await registerAndLogin('owner-a@example.test');
    const teacherB = await registerAndLogin('owner-b@example.test');

    const created = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send(buildExperimentPayload());
    const expId = created.body.data.id;

    // Malformed ObjectId -> 400
    const badId = await request(app)
      .get('/api/v1/experiments/not-an-object-id')
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    // Foreign teacher -> 404 NOT_FOUND
    const foreignRead = await request(app)
      .get(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacherB.token}`);
    expect(foreignRead.status).toBe(404);
    expect(foreignRead.body.error.code).toBe('NOT_FOUND');

    const foreignUpdate = await request(app)
      .put(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacherB.token}`)
      .send({ title: 'Hijacked' });
    expect(foreignUpdate.status).toBe(404);

    // Owned partial update preserves omitted fields
    const updateRes = await request(app)
      .put(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ title: 'Updated Refraction Lab' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.title).toBe('Updated Refraction Lab');
    expect(updateRes.body.data.concept).toBe('Light Refraction');
    expect(updateRes.body.data.prerequisites).toEqual(['Basic angle measurement']);

    // Active run status blocks update with 409 INVALID_STATE
    await ExperimentModel.updateOne({ _id: expId }, { $set: { status: 'Simulating' } });
    const blockedUpdate = await request(app)
      .put(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ title: 'Should Fail' });
    expect(blockedUpdate.status).toBe(409);
    expect(blockedUpdate.body.error.code).toBe('INVALID_STATE');
  });

  it('copies an owned experiment and its explanations into an isolated new Draft', async () => {
    const teacherA = await registerAndLogin('copy-a@example.test');
    const teacherB = await registerAndLogin('copy-b@example.test');

    const created = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send(buildExperimentPayload());
    const sourceId = created.body.data.id;

    const expRes = await request(app)
      .post(`/api/v1/experiments/${sourceId}/explanations`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send(buildExplanationPayload());
    const sourceExpId = expRes.body.data.id;

    // Simulate completed status & version bump on source
    await request(app)
      .put(`/api/v1/explanations/${sourceExpId}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ content: 'Updated source explanation content.' });
    await ExperimentModel.updateOne(
      { _id: sourceId },
      { $set: { status: 'Completed', lastRunAt: new Date() } }
    );

    // Foreign copy denied with 404
    const foreignCopy = await request(app)
      .post(`/api/v1/experiments/${sourceId}/copy`)
      .set('Authorization', `Bearer ${teacherB.token}`);
    expect(foreignCopy.status).toBe(404);

    // Owner copy creates clean isolated Draft with version 1 explanations
    const copyRes = await request(app)
      .post(`/api/v1/experiments/${sourceId}/copy`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(copyRes.status).toBe(201);
    expect(copyRes.body.data.id).not.toBe(sourceId);
    expect(copyRes.body.data.status).toBe('Draft');
    expect(copyRes.body.data.lastRunAt).toBeNull();
    expect(copyRes.body.data.explanationCount).toBe(1);

    const copiedList = await request(app)
      .get(`/api/v1/experiments/${copyRes.body.data.id}/explanations`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(copiedList.status).toBe(200);
    expect(copiedList.body.data).toHaveLength(1);
    expect(copiedList.body.data[0].id).not.toBe(sourceExpId);
    expect(copiedList.body.data[0].version).toBe(1);

    // Editing copied explanation does not alter source explanation
    await request(app)
      .put(`/api/v1/explanations/${copiedList.body.data[0].id}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ title: 'Modified Copy Explanation' });

    const sourceListAfter = await request(app)
      .get(`/api/v1/experiments/${sourceId}/explanations`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(sourceListAfter.body.data[0].title).toBe('Analogy-First Explanation');
  });

  it('deletes eligible unstarted Draft and its explanations (204) and blocks started/completed experiments (409)', async () => {
    const teacherA = await registerAndLogin('del-a@example.test');
    const teacherB = await registerAndLogin('del-b@example.test');

    const created = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send(buildExperimentPayload());
    const expId = created.body.data.id;

    await request(app)
      .post(`/api/v1/experiments/${expId}/explanations`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send(buildExplanationPayload());

    // Foreign delete -> 404
    const foreignDel = await request(app)
      .delete(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacherB.token}`);
    expect(foreignDel.status).toBe(404);

    // Eligible Draft delete -> 204 & cleans up child explanations
    const delRes = await request(app)
      .delete(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(delRes.status).toBe(204);
    expect(await ExplanationModel.countDocuments({ experimentId: expId })).toBe(0);

    // Started/Completed experiment delete blocked per P2-DEC-01 -> 409 INVALID_STATE
    const completed = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send(buildExperimentPayload({ title: 'Historical Completed Experiment' }));
    await ExperimentModel.updateOne(
      { _id: completed.body.data.id },
      { $set: { status: 'Completed', lastRunAt: new Date() } }
    );

    const blockedDel = await request(app)
      .delete(`/api/v1/experiments/${completed.body.data.id}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(blockedDel.status).toBe(409);
    expect(blockedDel.body.error.code).toBe('INVALID_STATE');
  });
});

describe('Phase 2 — Explanations Unlimited Count, Versioning, Duplicate & Pre-Run Delete (P2-TEST-02)', () => {
  it('supports unlimited explanation count (12+), sorting, pagination, and accurate explanationCount', async () => {
    const teacher = await registerAndLogin('unlimited@example.test');
    const created = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send(buildExperimentPayload());
    const expId = created.body.data.id;

    for (let i = 0; i < 12; i += 1) {
      const res = await request(app)
        .post(`/api/v1/experiments/${expId}/explanations`)
        .set('Authorization', `Bearer ${teacher.token}`)
        .send(
          buildExplanationPayload({
            title: `Explanation ${i + 1}`,
            sequence: i,
          })
        );
      expect(res.status).toBe(201);
      expect(res.body.data.version).toBe(1);
    }

    const expAfter = await request(app)
      .get(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(expAfter.body.data.explanationCount).toBe(12);

    const page1 = await request(app)
      .get(`/api/v1/experiments/${expId}/explanations?page=1&limit=5&sortBy=sequence&sortOrder=asc`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(page1.status).toBe(200);
    expect(page1.body.meta).toEqual({ page: 1, limit: 5, total: 12 });
    expect(page1.body.data[0].title).toBe('Explanation 1');
    expect(page1.body.data[4].title).toBe('Explanation 5');
  });

  it('increments explanation version on content edit, duplicates independently, and guards pre-run deletion', async () => {
    const teacherA = await registerAndLogin('exp-a@example.test');
    const teacherB = await registerAndLogin('exp-b@example.test');

    const created = await request(app)
      .post('/api/v1/experiments')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send(buildExperimentPayload());
    const expId = created.body.data.id;

    const addRes = await request(app)
      .post(`/api/v1/experiments/${expId}/explanations`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send(buildExplanationPayload());
    const explanationId = addRes.body.data.id;
    expect(addRes.body.data.version).toBe(1);

    // No-op update keeps version at 1
    const noopRes = await request(app)
      .put(`/api/v1/explanations/${explanationId}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ title: 'Analogy-First Explanation' });
    expect(noopRes.status).toBe(200);
    expect(noopRes.body.data.version).toBe(1);

    // Real content update increments version to 2
    const editRes = await request(app)
      .put(`/api/v1/explanations/${explanationId}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ content: 'Expanded step-by-step refraction explanation.' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.version).toBe(2);

    // Foreign teacher cannot edit, duplicate, or delete (404 NOT_FOUND)
    const foreignEdit = await request(app)
      .put(`/api/v1/explanations/${explanationId}`)
      .set('Authorization', `Bearer ${teacherB.token}`)
      .send({ content: 'Unauthorized edit' });
    expect(foreignEdit.status).toBe(404);

    // Duplicate creates independent editable explanation at version 1
    const dupRes = await request(app)
      .post(`/api/v1/explanations/${explanationId}/duplicate`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.id).not.toBe(explanationId);
    expect(dupRes.body.data.version).toBe(1);

    await request(app)
      .put(`/api/v1/explanations/${dupRes.body.data.id}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ title: 'Independent Variant' });

    const listBeforeDelete = await request(app)
      .get(`/api/v1/experiments/${expId}/explanations`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(listBeforeDelete.body.data).toHaveLength(2);
    expect(
      listBeforeDelete.body.data.find((e) => e.id === explanationId).title
    ).toBe('Analogy-First Explanation');

    // Pre-run delete succeeds (204) and decrements explanationCount
    const delDup = await request(app)
      .delete(`/api/v1/explanations/${dupRes.body.data.id}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(delDup.status).toBe(204);

    const expAfterDel = await request(app)
      .get(`/api/v1/experiments/${expId}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(expAfterDel.body.data.explanationCount).toBe(1);

    // Once experiment has started (lastRunAt set / Completed), delete returns 409 INVALID_STATE
    await ExperimentModel.updateOne(
      { _id: expId },
      { $set: { status: 'Completed', lastRunAt: new Date() } }
    );

    const blockedDelete = await request(app)
      .delete(`/api/v1/explanations/${explanationId}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe('INVALID_STATE');
  });
});
