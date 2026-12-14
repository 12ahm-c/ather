import fs from 'node:fs';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadConfig } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { createRunJobQueue } from '../src/infrastructure/jobs/run-job-queue.js';
import {
  buildRunProcessingRuntime,
  createRunWorkerLoop,
} from '../src/infrastructure/jobs/run-worker.js';
import { createMockAdapter } from '../src/modules/ai-provider/mock.adapter.js';
import {
  ErrorCodes,
  aiProviderTimeoutError,
} from '../src/shared/errors/app-error.js';
import { UserModel } from '../src/modules/users/user.model.js';
import { AuthSessionModel } from '../src/modules/auth/auth-session.model.js';
import { ExperimentModel } from '../src/modules/experiments/experiment.model.js';
import { ExplanationModel } from '../src/modules/explanations/explanation.model.js';
import { VirtualLearnerModel } from '../src/modules/learners/virtual-learner.model.js';
import { ExperimentRunModel } from '../src/modules/runs/experiment-run.model.js';
import { SimulationModel } from '../src/modules/simulations/simulation.model.js';
import { AssessmentModel } from '../src/modules/assessments/assessment.model.js';
import { ReportModel } from '../src/modules/reports/report.model.js';

let mongoServer;
let config;
let app;
let aiCallCounter = 0;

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

async function registerAndLogin(email, targetApp = app) {
  const payload = {
    fullName: `Teacher ${email}`,
    email,
    password: 'StrongPassword123!',
    subject: 'Physics',
    specialization: 'Optics',
    educationLevel: 'High School',
  };
  await request(targetApp).post('/api/v1/auth/register').send(payload);
  const res = await request(targetApp).post('/api/v1/auth/login').send({
    email: payload.email,
    password: payload.password,
  });
  return {
    user: res.body.data.user,
    token: res.body.data.credential,
  };
}

/**
 * Clearly marked SYNTHETIC test fixtures only — never product catalogue entries.
 */
async function createSyntheticLearnerFixtures() {
  return VirtualLearnerModel.create([
    {
      name: 'Synthetic Learner Alpha',
      avatar: 'synthetic-alpha',
      description: 'Synthetic stepwise test learner.',
      cognitiveProfile: 'Stepwise reasoner',
      initialKnowledge: 'Foundational',
      strengths: ['Structured definitions'],
      weaknesses: ['Fast conceptual jumps'],
      commonMisconceptions: ['Confuses speed with wavelength'],
      learningBehavior: 'Step-by-step progression',
      responsePatterns: 'Prefers worked examples',
      isActive: true,
    },
    {
      name: 'Synthetic Learner Beta',
      avatar: 'synthetic-beta',
      description: 'Synthetic analogy test learner.',
      cognitiveProfile: 'Analogy learner',
      initialKnowledge: 'Beginner',
      strengths: ['Real-world analogies'],
      weaknesses: ['Abstract symbolic transfer'],
      commonMisconceptions: ['Overgeneralizes concrete example'],
      learningBehavior: 'Analogy-driven',
      responsePatterns: 'Maps concepts to everyday events',
      isActive: true,
    },
  ]);
}

async function setupConfiguredExperiment(token, learners, targetApp = app) {
  const expRes = await request(targetApp)
    .post('/api/v1/experiments')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Refraction Full Analysis Lab',
      subject: 'Physics',
      educationLevel: 'High School',
      concept: 'Refraction of light',
      description: 'Compare two teaching approaches end-to-end.',
      learningObjectives: ['Explain why light bends', 'Apply refraction in new media'],
      prerequisites: ['Wave speed basics'],
      selectedLearners: learners.map((l) => String(l._id)),
    });
  const experimentId = expRes.body.data.id;

  const exp1 = await request(targetApp)
    .post(`/api/v1/experiments/${experimentId}/explanations`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Explanation One — Analogy',
      content: 'Light slows down and bends like car wheels crossing from pavement into mud.',
      examples: ['Bent straw in a glass of water'],
      analogies: ['Car wheels hitting mud at an angle'],
      teachingMethod: 'Analogy first',
      sequence: 1,
    });

  const exp2 = await request(targetApp)
    .post(`/api/v1/experiments/${experimentId}/explanations`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Explanation Two — Formal Law',
      content: 'Snell law relates refractive index and angle via n1*sin(theta1) = n2*sin(theta2).',
      examples: [],
      analogies: [],
      teachingMethod: 'Formal definition',
      sequence: 2,
    });

  return {
    experimentId,
    explanations: [exp1.body.data, exp2.body.data],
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
    ExperimentRunModel.syncIndexes(),
    SimulationModel.syncIndexes(),
    AssessmentModel.syncIndexes(),
    ReportModel.syncIndexes(),
  ]);

  config = loadConfig(
    {
      NODE_ENV: 'test',
      AI_PROVIDER_MODE: 'mock',
      GROK_MODEL: 'grok-3-mini',
      RUN_WORKER_CONCURRENCY: '2',
      AUTH_JWT_SECRET: 'test-secret-for-phase-6-analysis-and-reports-tests-123456',
      AUTH_BCRYPT_ROUNDS: '4',
      RATE_LIMIT_AUTH_MAX: '500',
      RATE_LIMIT_AI_MAX: '500',
    },
    { requireDb: false }
  );

  const baseMock = createMockAdapter({ model: 'grok-3-mini' });
  const countedAdapter = {
    providerName: baseMock.providerName,
    modelName: baseMock.modelName,
    async generateJson(params) {
      aiCallCounter += 1;
      return baseMock.generateJson(params);
    },
  };

  app = createApp({
    config,
    runJobQueue: createRunJobQueue(),
    aiAdapter: countedAdapter,
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  aiCallCounter = 0;
  await Promise.all([
    UserModel.deleteMany({}),
    AuthSessionModel.deleteMany({}),
    ExperimentModel.deleteMany({}),
    ExplanationModel.deleteMany({}),
    VirtualLearnerModel.deleteMany({}),
    ExperimentRunModel.deleteMany({}),
    SimulationModel.deleteMany({}),
    AssessmentModel.deleteMany({}),
    ReportModel.deleteMany({}),
  ]);
});

describe('Phase 6 Backend — Stage 7 Analysis, Report Gating & Zero-AI Reads (P6-TEST-01)', () => {
  it('withholds results/reports with 409 RUN_NOT_COMPLETE before completion, completes Stage 7 into Reports, and serves persisted reads with ZERO AI calls', async () => {
    const teacherA = await registerAndLogin('report-owner@example.test');
    const teacherB = await registerAndLogin('report-other@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId } = await setupConfiguredExperiment(teacherA.token, learners);

    const startRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(startRes.status).toBe(202);
    const runId = startRes.body.data.id;

    // Report gating BEFORE Completed -> 409 RUN_NOT_COMPLETE
    const earlyReport = await request(app)
      .get(`/api/v1/reports/${runId}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(earlyReport.status).toBe(409);
    expect(earlyReport.body.error.code).toBe('RUN_NOT_COMPLETE');

    const earlyResults = await request(app)
      .get(`/api/v1/runs/${runId}/results`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(earlyResults.status).toBe(409);
    expect(earlyResults.body.error.code).toBe('RUN_NOT_COMPLETE');

    // Run full worker Stages 1-7 through Completed
    const runtime = buildRunProcessingRuntime({ config });
    const workerLoop = createRunWorkerLoop({
      runOrchestrator: runtime.runOrchestrator,
      config,
      workerId: 'phase6-worker-1',
    });
    const cycle = await workerLoop.runOneCycle();
    expect(cycle.claimed).toBe(true);
    expect(cycle.outcome.status).toBe('Completed');
    expect(cycle.outcome.analyzingCompleted).toBe(true);

    // Check run status & experiment latestCompletedRunId
    const statusRes = await request(app)
      .get(`/api/v1/runs/${runId}/status`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('Completed');
    expect(statusRes.body.data.completedAt).toBeTruthy();

    const expRes = await request(app)
      .get(`/api/v1/experiments/${experimentId}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(expRes.body.data.status).toBe('Completed');
    expect(expRes.body.data.latestCompletedRunId).toBe(runId);

    // Verify ZERO AI calls occur when reading saved report & results!
    const callsBeforeReads = aiCallCounter;

    const reportRes = await request(app)
      .get(`/api/v1/reports/${runId}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(reportRes.status).toBe(200);
    const report = reportRes.body.data;
    expect(report.overallResults.explanationsTested).toBe(2);
    expect(report.overallResults.learnersParticipated).toBe(2);
    expect(report.overallResults.bestExplanationTitle).toBeTruthy();
    expect(report.overallResults.keyFindings.length).toBeGreaterThan(0);
    expect(report.explanationComparisons).toHaveLength(2);
    expect(report.explanationAnalyses).toHaveLength(2);
    expect(report.learnerComparisons).toHaveLength(2);
    expect(report.insights.length).toBeGreaterThan(0);
    expect(report.recommendations.length).toBeGreaterThan(0);
    expect(report.scientificCaveat).toMatch(/deterministic mock provider/i);
    expect(report.scientificCaveat).toMatch(/illustrative test data/i);
    expect(report.generatedAt).toBeTruthy();

    const resultsRes = await request(app)
      .get(`/api/v1/runs/${runId}/results`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(resultsRes.status).toBe(200);
    expect(resultsRes.body.data.simulations).toHaveLength(4);
    expect(resultsRes.body.data.assessments).toHaveLength(4);
    expect(resultsRes.body.data.scientificCaveat).toBe(report.scientificCaveat);

    expect(aiCallCounter).toBe(callsBeforeReads);

    // Ownership isolation: Teacher B gets 404 NOT_FOUND on report and results
    const foreignReport = await request(app)
      .get(`/api/v1/reports/${runId}`)
      .set('Authorization', `Bearer ${teacherB.token}`);
    const foreignResults = await request(app)
      .get(`/api/v1/runs/${runId}/results`)
      .set('Authorization', `Bearer ${teacherB.token}`);
    expect(foreignReport.status).toBe(404);
    expect(foreignResults.status).toBe(404);
  });

  it('recovers Stage 7 failure on retry without repeating Stages 1-6', async () => {
    const teacher = await registerAndLogin('stage7-retry@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId } = await setupConfiguredExperiment(teacher.token, learners);

    const startRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    const runId = startRes.body.data.id;

    const baseMock = createMockAdapter({ model: 'grok-3-mini' });
    const counts = {
      concept_analysis: 0,
      learner_simulation: 0,
      assessment_generation: 0,
      learner_answer_simulation: 0,
      assessment_grading: 0,
      report_analysis: 0,
    };
    let failStage7 = true;

    const flakyAdapter = {
      providerName: baseMock.providerName,
      modelName: baseMock.modelName,
      async generateJson(params) {
        counts[params.operation] += 1;
        if (params.operation === 'report_analysis' && failStage7) {
          throw aiProviderTimeoutError();
        }
        return baseMock.generateJson(params);
      },
    };

    const runtime = buildRunProcessingRuntime({ config, aiAdapter: flakyAdapter });
    const attempt1 = await runtime.runOrchestrator.processRun(runId, { workerId: 'w-s7-1' });
    expect(attempt1.status).toBe('Failed');
    expect(attempt1.failedStage).toBe('Analyzing');

    const retryRes = await request(app)
      .post(`/api/v1/runs/${runId}/retry`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(retryRes.status).toBe(202);

    failStage7 = false;
    const beforeRetry = { ...counts };
    const attempt2 = await runtime.runOrchestrator.processRun(runId, { workerId: 'w-s7-2' });
    expect(attempt2.status).toBe('Completed');

    // Stages 1-6 were NOT repeated; only Stage 7 ran once
    expect(counts.concept_analysis).toBe(beforeRetry.concept_analysis);
    expect(counts.learner_simulation).toBe(beforeRetry.learner_simulation);
    expect(counts.assessment_generation).toBe(beforeRetry.assessment_generation);
    expect(counts.learner_answer_simulation).toBe(beforeRetry.learner_answer_simulation);
    expect(counts.assessment_grading).toBe(beforeRetry.assessment_grading);
    expect(counts.report_analysis - beforeRetry.report_analysis).toBe(1);
  });
});

describe('Phase 6 Backend — Proposal-Only AI Assistance, Re-Experimentation & History Integrity (P6-TEST-02)', () => {
  it('returns validated proposals without mutating DB, enforces ownership, preserves Run #1 immutability across Run #2, and protects completed experiments on delete', async () => {
    const teacherA = await registerAndLogin('ai-owner@example.test');
    const teacherB = await registerAndLogin('ai-other@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId, explanations } = await setupConfiguredExperiment(teacherA.token, learners);
    const exp1Id = explanations[0].id;

    // 1. POST /ai/suggest-explanation returns proposal without creating any Explanation
    const suggestRes = await request(app)
      .post('/api/v1/ai/suggest-explanation')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({
        experimentId,
        learningObjectives: ['Explain why light bends'],
        instruction: 'Use an intuitive everyday analogy.',
      });
    expect(suggestRes.status).toBe(200);
    expect(suggestRes.body.data.proposal.title).toBeTruthy();
    expect(suggestRes.body.data.proposal.content).toBeTruthy();
    expect(await ExplanationModel.countDocuments({ experimentId })).toBe(2);

    // Foreign teacher blocked (404)
    const foreignSuggest = await request(app)
      .post('/api/v1/ai/suggest-explanation')
      .set('Authorization', `Bearer ${teacherB.token}`)
      .send({
        experimentId,
        learningObjectives: ['Explain why light bends'],
      });
    expect(foreignSuggest.status).toBe(404);

    // 2. POST /ai/improve-explanation returns proposal without mutating live explanation
    const beforeExp = await ExplanationModel.findById(exp1Id).lean();
    const improveRes = await request(app)
      .post('/api/v1/ai/improve-explanation')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({
        explanationId: exp1Id,
        instruction: 'Clarify the boundary with reflection.',
      });
    expect(improveRes.status).toBe(200);
    expect(improveRes.body.data.proposal.title).toContain('Proposed Revision');

    const afterImproveExp = await ExplanationModel.findById(exp1Id).lean();
    expect(afterImproveExp.content).toBe(beforeExp.content);
    expect(afterImproveExp.version).toBe(beforeExp.version);

    const foreignImprove = await request(app)
      .post('/api/v1/ai/improve-explanation')
      .set('Authorization', `Bearer ${teacherB.token}`)
      .send({ explanationId: exp1Id });
    expect(foreignImprove.status).toBe(404);

    // 3. Complete Run #1, then teacher explicitly approves & saves revision, then runs Run #2
    const run1Start = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    const run1Id = run1Start.body.data.id;

    const runtime = buildRunProcessingRuntime({ config });
    await runtime.runOrchestrator.processRun(run1Id, { workerId: 'w-r1' });

    const run1ReportBefore = (
      await request(app)
        .get(`/api/v1/reports/${run1Id}`)
        .set('Authorization', `Bearer ${teacherA.token}`)
    ).body.data;

    // Teacher explicitly applies proposal via PUT /explanations/:id
    const updateRes = await request(app)
      .put(`/api/v1/explanations/${exp1Id}`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({
        title: improveRes.body.data.proposal.title,
        content: improveRes.body.data.proposal.content,
        examples: improveRes.body.data.proposal.examples,
        analogies: improveRes.body.data.proposal.analogies,
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.version).toBe(2);

    // Start & complete Run #2
    const run2Start = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(run2Start.status).toBe(202);
    const run2Id = run2Start.body.data.id;
    await runtime.runOrchestrator.processRun(run2Id, { workerId: 'w-r2' });

    // Run #1 report & snapshot remain completely unchanged!
    const run1ReportAfter = (
      await request(app)
        .get(`/api/v1/reports/${run1Id}`)
        .set('Authorization', `Bearer ${teacherA.token}`)
    ).body.data;
    expect(run1ReportAfter).toEqual(run1ReportBefore);

    const run2Report = (
      await request(app)
        .get(`/api/v1/reports/${run2Id}`)
        .set('Authorization', `Bearer ${teacherA.token}`)
    ).body.data;
    expect(run2Report.runNumber).toBe(2);
    expect(run2Report.explanationComparisons[0].title).toContain('Proposed Revision');

    // 4. Policy-gated delete & isolated copy
    const deleteCompleted = await request(app)
      .delete(`/api/v1/experiments/${experimentId}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(deleteCompleted.status).toBe(409);
    expect(deleteCompleted.body.error.code).toBe('INVALID_STATE');

    const copyRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/copy`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(copyRes.status).toBe(201);
    expect(copyRes.body.data.status).toBe('Draft');
    expect(copyRes.body.data.latestCompletedRunId).toBeNull();

    const deleteDraftCopy = await request(app)
      .delete(`/api/v1/experiments/${copyRes.body.data.id}`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(deleteDraftCopy.status).toBe(204);
  });

  it('maps AI provider timeout (504) cleanly on /ai/improve-explanation', async () => {
    const timeoutApp = createApp({
      config,
      runJobQueue: createRunJobQueue(),
      aiAdapter: {
        providerName: 'grok',
        modelName: 'grok-3-mini',
        async generateJson() {
          throw aiProviderTimeoutError();
        },
      },
    });
    const teacher = await registerAndLogin('ai-timeout@example.test', timeoutApp);
    const learners = await createSyntheticLearnerFixtures();
    const { explanations } = await setupConfiguredExperiment(teacher.token, learners, timeoutApp);

    const res = await request(timeoutApp)
      .post('/api/v1/ai/improve-explanation')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ explanationId: explanations[0].id });
    expect(res.status).toBe(504);
    expect(res.body.error.code).toBe(ErrorCodes.AI_PROVIDER_TIMEOUT);
  });
});
