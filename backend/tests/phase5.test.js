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
import {
  ASSESSMENT_QUESTION_TYPES,
  AssessmentModel,
} from '../src/modules/assessments/assessment.model.js';

let mongoServer;
let config;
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
 * Clearly marked SYNTHETIC test fixtures only — never product catalogue entries.
 */
async function createSyntheticLearnerFixtures() {
  return VirtualLearnerModel.create([
    {
      name: 'Synthetic Learner Alpha',
      avatar: 'synthetic-alpha',
      description: 'Synthetic test profile A (stepwise).',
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
      description: 'Synthetic test profile B (analogy-driven).',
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

async function setupConfiguredExperiment(token, learners) {
  const expRes = await request(app)
    .post('/api/v1/experiments')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Refraction Automated Assessment Lab',
      subject: 'Physics',
      educationLevel: 'High School',
      concept: 'Refraction of light',
      description: 'Compare two explanations of refraction through automated assessment.',
      learningObjectives: ['Explain why light bends', 'Apply refraction to a new medium'],
      prerequisites: ['Wave speed basics'],
      selectedLearners: learners.map((l) => String(l._id)),
    });
  const experimentId = expRes.body.data.id;

  const exp1 = await request(app)
    .post(`/api/v1/experiments/${experimentId}/explanations`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Explanation One — Analogy',
      content: 'SIBLING_SECRET_ALPHA: Light bends like wheels slowing down in mud.',
      examples: ['Bent straw in water'],
      analogies: ['Car wheels hitting mud at an angle'],
      teachingMethod: 'Analogy first',
      sequence: 1,
    });

  const exp2 = await request(app)
    .post(`/api/v1/experiments/${experimentId}/explanations`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Explanation Two — Formal Law',
      content: 'SIBLING_SECRET_BETA: Snell law states n1 * sin(theta1) = n2 * sin(theta2).',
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
  ]);

  config = loadConfig(
    {
      NODE_ENV: 'test',
      AI_PROVIDER_MODE: 'mock',
      GROK_MODEL: 'grok-3-mini',
      RUN_WORKER_CONCURRENCY: '2',
      AUTH_JWT_SECRET: 'test-secret-for-phase-5-assessment-engine-tests-123456',
      AUTH_BCRYPT_ROUNDS: '4',
      RATE_LIMIT_AUTH_MAX: '500',
    },
    { requireDb: false }
  );

  const runJobQueue = createRunJobQueue({
    onEnqueue: async (job) => {
      enqueuedJobs.push(job);
    },
  });

  app = createApp({ config, runJobQueue });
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
    SimulationModel.deleteMany({}),
    AssessmentModel.deleteMany({}),
  ]);
});

describe('Phase 5 Backend — Comparable Assessment Generation, Constrained Answering & Standardized Grading (P5-TEST-01 & P5-TEST-02)', () => {
  it('generates comparable assessment sets, constrains Stage 5 answers to pair simulation state, grades with 5 rubric criteria, and withholds Completed status', async () => {
    const teacher = await registerAndLogin('assess-full@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId, explanations } = await setupConfiguredExperiment(teacher.token, learners);

    const startRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(startRes.status).toBe(202);
    const runId = startRes.body.data.id;

    // Spy adapter to verify prompt isolation and operation counts across Stages 1–6
    const baseMock = createMockAdapter({ model: 'grok-3-mini' });
    const capturedCalls = [];
    const spyAdapter = {
      providerName: baseMock.providerName,
      modelName: baseMock.modelName,
      async generateJson(params) {
        capturedCalls.push({
          operation: params.operation,
          userPrompt: params.userPrompt,
        });
        return baseMock.generateJson(params);
      },
    };

    const runtime = buildRunProcessingRuntime({
      config,
      aiAdapter: spyAdapter,
      enableAnalysis: false,
    });
    const workerLoop = createRunWorkerLoop({
      runOrchestrator: runtime.runOrchestrator,
      config,
      workerId: 'phase5-worker-1',
    });

    const cycle = await workerLoop.runOneCycle();
    expect(cycle.claimed).toBe(true);
    expect(cycle.runId).toBe(runId);
    expect(cycle.outcome.simulatingCompleted).toBe(true);
    expect(cycle.outcome.assessingCompleted).toBe(true);
    expect(cycle.outcome.status).toBe('Assessing');
    expect(cycle.outcome.totalPairs).toBe(4);

    // Verify expected call counts: 1 Stage1 + 4 Stage3 + 1 Stage4 + 4 Stage5 + 4 Stage6
    expect(capturedCalls.filter((c) => c.operation === 'concept_analysis')).toHaveLength(1);
    expect(capturedCalls.filter((c) => c.operation === 'learner_simulation')).toHaveLength(4);
    expect(capturedCalls.filter((c) => c.operation === 'assessment_generation')).toHaveLength(1);
    expect(capturedCalls.filter((c) => c.operation === 'learner_answer_simulation')).toHaveLength(4);
    expect(capturedCalls.filter((c) => c.operation === 'assessment_grading')).toHaveLength(4);

    // Verify Stage 5 prompts contain ONLY simulated acquired state (never raw sibling explanation text!)
    const stage5Calls = capturedCalls.filter((c) => c.operation === 'learner_answer_simulation');
    for (const call of stage5Calls) {
      expect(call.userPrompt).toContain('acquiredSimulationState');
      expect(call.userPrompt).not.toContain('SIBLING_SECRET_ALPHA');
      expect(call.userPrompt).not.toContain('SIBLING_SECRET_BETA');
    }

    // Verify run persisted at Assessing with assessingCompletedAt set, NOT prematurely Completed (P5-DEC-04)
    const runDoc = await ExperimentRunModel.findById(runId).lean();
    expect(runDoc.status).toBe('Assessing');
    expect(runDoc.currentStage).toBe('Assessing');
    expect(runDoc.completedAt).toBeNull();
    expect(runDoc.stageCheckpoints.initializingCompletedAt).toBeTruthy();
    expect(runDoc.stageCheckpoints.simulatingCompletedAt).toBeTruthy();
    expect(runDoc.stageCheckpoints.assessmentBlueprintsCompletedAt).toBeTruthy();
    expect(runDoc.stageCheckpoints.assessingCompletedAt).toBeTruthy();

    // Verify Stage 4 comparability across both explanations
    expect(runDoc.assessmentBlueprints.setsByExplanation).toHaveLength(2);
    const [setA, setB] = runDoc.assessmentBlueprints.setsByExplanation;
    expect(setA.questions).toHaveLength(6);
    expect(setB.questions).toHaveLength(6);
    expect(new Set(setA.questions.map((q) => q.type)).size).toBe(ASSESSMENT_QUESTION_TYPES.length);
    expect(new Set(setB.questions.map((q) => q.type)).size).toBe(ASSESSMENT_QUESTION_TYPES.length);
    expect(runDoc.assessmentBlueprints.difficultyDistribution).toEqual({
      foundational: 2,
      intermediate: 2,
      transfer: 2,
    });

    // Verify 4 completed Assessment records linked to (run, explanation, learner, simulation)
    const assessments = await AssessmentModel.find({ experimentRunId: runId }).lean();
    expect(assessments).toHaveLength(4);

    for (const doc of assessments) {
      expect(doc.status).toBe('Completed');
      expect(doc.simulationId).toBeTruthy();
      expect(doc.questions).toHaveLength(6);
      expect(doc.answers).toHaveLength(6);
      expect(doc.evaluationCriteria.sharedCriteria.length).toBeGreaterThan(0);

      // Standardized 5 rubric dimensions + transfer + overall (0-100) + perQuestion scores
      expect(doc.scores.overall).toBeGreaterThanOrEqual(0);
      expect(doc.scores.overall).toBeLessThanOrEqual(100);
      expect(doc.scores.answerCorrectness).toBeGreaterThanOrEqual(0);
      expect(doc.scores.conceptualUnderstanding).toBeGreaterThanOrEqual(0);
      expect(doc.scores.applicationCorrectness).toBeGreaterThanOrEqual(0);
      expect(doc.scores.reasoningQuality).toBeGreaterThanOrEqual(0);
      expect(doc.scores.conceptDistinction).toBeGreaterThanOrEqual(0);
      expect(doc.scores.transferScore).toBeGreaterThanOrEqual(0);
      expect(doc.scores.perQuestion).toHaveLength(6);

      // Grounded feedback & stage-level generation metadata
      expect(doc.feedback.summary).toBeTruthy();
      expect(doc.feedback.groundedRationale).toBeTruthy();
      expect(doc.generationMetadata.questionGeneration.model).toBe('grok-3-mini');
      expect(doc.generationMetadata.answerSimulation.model).toBe('grok-3-mini');
      expect(doc.generationMetadata.grading.model).toBe('grok-3-mini');
    }

    // Verify API GET /runs/:runId/status reflects Assessing and no fake percentages
    const statusRes = await request(app)
      .get(`/api/v1/runs/${runId}/status`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('Assessing');
    expect(statusRes.body.data.currentStage).toBe('Assessing');
    expect(statusRes.body.data.completedAt).toBeNull();
    expect(explanations).toHaveLength(2);
  });

  it('rejects non-comparable Stage 4 question sets (502 AI_PROVIDER_ERROR) before persisting to MongoDB', async () => {
    const teacher = await registerAndLogin('non-comparable@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId } = await setupConfiguredExperiment(teacher.token, learners);

    const startRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    const runId = startRes.body.data.id;

    const baseMock = createMockAdapter({ model: 'grok-3-mini' });
    const biasedAdapter = {
      providerName: baseMock.providerName,
      modelName: baseMock.modelName,
      async generateJson(params) {
        const res = await baseMock.generateJson(params);
        if (params.operation === 'assessment_generation') {
          // Make Explanation 2 unfairly easier (all foundational) to trigger comparability check
          res.data.setsByExplanation[1].questions = res.data.setsByExplanation[1].questions.map(
            (q) => ({ ...q, difficulty: 'foundational' })
          );
        }
        return res;
      },
    };

    const runtime = buildRunProcessingRuntime({
      config,
      aiAdapter: biasedAdapter,
      enableAnalysis: false,
    });
    const outcome = await runtime.runOrchestrator.processRun(runId, {
      workerId: 'phase5-biased-check',
    });

    expect(outcome.status).toBe('Failed');
    expect(outcome.failedStage).toBe('Assessing');
    expect(outcome.errorCode).toBe(ErrorCodes.AI_PROVIDER_ERROR);

    // Neither blueprints nor assessments were persisted from the non-comparable payload
    const runDoc = await ExperimentRunModel.findById(runId).lean();
    expect(runDoc.assessmentBlueprints).toBeNull();
    expect(await AssessmentModel.countDocuments({ experimentRunId: runId })).toBe(0);
    // Earlier Phase 4 simulations remain intact!
    expect(await SimulationModel.countDocuments({ experimentRunId: runId, status: 'Completed' })).toBe(4);
  });
});

describe('Phase 5 Backend — Simulation Gating, Partial Failure & Granular Retry/Resume (P5-TEST-03)', () => {
  it('blocks assessment generation when required simulations are incomplete', async () => {
    const teacher = await registerAndLogin('gate-check@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId } = await setupConfiguredExperiment(teacher.token, learners);

    const startRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    const runDoc = await ExperimentRunModel.findById(startRes.body.data.id).lean();

    const runtime = buildRunProcessingRuntime({ config });
    await expect(
      runtime.assessmentGeneratorService.generateAndPersistAssessments(runDoc)
    ).rejects.toMatchObject({ status: 409, code: ErrorCodes.INVALID_STATE });
  });

  it('preserves completed stages across Stage 5 and Stage 6 partial failures and resumes only missing steps on POST /runs/:runId/retry', async () => {
    const teacher = await registerAndLogin('granular-retry@example.test');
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
    };

    let failStage5OnThird = true;
    let failStage6OnFourth = true;

    const flakyAdapter = {
      providerName: baseMock.providerName,
      modelName: baseMock.modelName,
      async generateJson(params) {
        counts[params.operation] += 1;
        if (
          params.operation === 'learner_answer_simulation' &&
          failStage5OnThird &&
          counts.learner_answer_simulation === 3
        ) {
          throw aiProviderTimeoutError();
        }
        if (
          params.operation === 'assessment_grading' &&
          failStage6OnFourth &&
          counts.assessment_grading === 4
        ) {
          throw aiProviderTimeoutError();
        }
        return baseMock.generateJson(params);
      },
    };

    const sequentialConfig = {
      ...config,
      worker: { ...config.worker, concurrency: 1 },
    };
    const runtime = buildRunProcessingRuntime({
      config: sequentialConfig,
      aiAdapter: flakyAdapter,
      enableAnalysis: false,
    });

    // Attempt 1: Stages 1-4 succeed; pairs 1 & 2 answer+grade; pair 3 fails in Stage 5
    const attempt1 = await runtime.runOrchestrator.processRun(runId, { workerId: 'w-1' });
    expect(attempt1.status).toBe('Failed');
    expect(attempt1.failedStage).toBe('Assessing');
    expect(attempt1.errorCode).toBe(ErrorCodes.AI_PROVIDER_TIMEOUT);
    expect(await AssessmentModel.countDocuments({ experimentRunId: runId, status: 'Completed' })).toBe(2);

    // Retry #1 via API -> 202 Accepted
    const retry1Res = await request(app)
      .post(`/api/v1/runs/${runId}/retry`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(retry1Res.status).toBe(202);
    expect(retry1Res.body.data.status).toBe('Ready');

    // Attempt 2: Stage 5 recovers; pairs 3 & 4 answer; pair 3 grades; pair 4 fails in Stage 6 (answers saved!)
    failStage5OnThird = false;
    const beforeAttempt2 = { ...counts };
    const attempt2 = await runtime.runOrchestrator.processRun(runId, { workerId: 'w-2' });
    expect(attempt2.status).toBe('Failed');
    expect(attempt2.failedStage).toBe('Assessing');

    // Stage 1, Stage 3, and Stage 4 MUST NOT have repeated!
    expect(counts.concept_analysis).toBe(beforeAttempt2.concept_analysis);
    expect(counts.learner_simulation).toBe(beforeAttempt2.learner_simulation);
    expect(counts.assessment_generation).toBe(beforeAttempt2.assessment_generation);
    // Only the 2 remaining pairs ran Stage 5 (answers)
    expect(counts.learner_answer_simulation - beforeAttempt2.learner_answer_simulation).toBe(2);
    expect(await AssessmentModel.countDocuments({ experimentRunId: runId, status: 'Completed' })).toBe(3);

    // Retry #2 via API -> 202 Accepted
    const retry2Res = await request(app)
      .post(`/api/v1/runs/${runId}/retry`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(retry2Res.status).toBe(202);

    // Attempt 3: Stage 6 recovers; ONLY the single remaining Stage 6 grading call executes!
    failStage6OnFourth = false;
    const beforeAttempt3 = { ...counts };
    const attempt3 = await runtime.runOrchestrator.processRun(runId, { workerId: 'w-3' });
    expect(attempt3.status).toBe('Assessing');
    expect(attempt3.assessingCompleted).toBe(true);

    // Crucial: Stage 1, 3, 4, AND Stage 5 had ZERO repeated calls on Retry #2! Only 1 Stage 6 call!
    expect(counts.concept_analysis).toBe(beforeAttempt3.concept_analysis);
    expect(counts.learner_simulation).toBe(beforeAttempt3.learner_simulation);
    expect(counts.assessment_generation).toBe(beforeAttempt3.assessment_generation);
    expect(counts.learner_answer_simulation).toBe(beforeAttempt3.learner_answer_simulation);
    expect(counts.assessment_grading - beforeAttempt3.assessment_grading).toBe(1);

    expect(await AssessmentModel.countDocuments({ experimentRunId: runId, status: 'Completed' })).toBe(4);
    const finalRun = await ExperimentRunModel.findById(runId).lean();
    expect(finalRun.status).toBe('Assessing');
    expect(finalRun.completedAt).toBeNull();
    expect(finalRun.stageCheckpoints.assessingCompletedAt).toBeTruthy();
  });

  it('reclaims and completes a crashed Assessing run with an expired worker lease', async () => {
    const teacher = await registerAndLogin('assess-crash@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId } = await setupConfiguredExperiment(teacher.token, learners);

    const startRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    const runId = startRes.body.data.id;

    // Complete Phase 4 first, then simulate crash while in Assessing with expired lease
    const phase4Runtime = buildRunProcessingRuntime({ config, enableAssessment: false });
    await phase4Runtime.runOrchestrator.processRun(runId, { workerId: 'sim-worker' });

    await ExperimentRunModel.updateOne(
      { _id: runId },
      {
        $set: {
          status: 'Assessing',
          currentStage: 'Assessing',
          workerLease: {
            workerId: 'dead-assess-worker',
            lockedAt: new Date(Date.now() - 300000),
            expiresAt: new Date(Date.now() - 60000),
          },
        },
      }
    );

    const fullRuntime = buildRunProcessingRuntime({ config, enableAnalysis: false });
    const workerLoop = createRunWorkerLoop({
      runOrchestrator: fullRuntime.runOrchestrator,
      config,
      workerId: 'recovery-assess-worker',
    });

    const cycle = await workerLoop.runOneCycle();
    expect(cycle.claimed).toBe(true);
    expect(cycle.runId).toBe(runId);
    expect(cycle.outcome.assessingCompleted).toBe(true);
    expect(await AssessmentModel.countDocuments({ experimentRunId: runId, status: 'Completed' })).toBe(4);
  });
});
