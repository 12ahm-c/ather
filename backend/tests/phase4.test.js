import fs from 'node:fs';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadConfig } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/infrastructure/logging/logger.js';
import { createRunJobQueue } from '../src/infrastructure/jobs/run-job-queue.js';
import {
  buildRunProcessingRuntime,
  createRunWorkerLoop,
} from '../src/infrastructure/jobs/run-worker.js';
import { createGrokAdapter } from '../src/modules/ai-provider/grok.adapter.js';
import { createMockAdapter } from '../src/modules/ai-provider/mock.adapter.js';
import { createAiProviderService } from '../src/modules/ai-provider/ai-provider.service.js';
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
import { z } from 'zod';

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
      title: 'Refraction Synthetic Lab',
      subject: 'Physics',
      educationLevel: 'High School',
      concept: 'Refraction of light',
      description: 'Compare two explanations of refraction.',
      learningObjectives: ['Explain why light bends', 'Apply refraction to water'],
      prerequisites: ['Wave speed basics'],
      selectedLearners: learners.map((l) => String(l._id)),
    });
  const experimentId = expRes.body.data.id;

  const exp1 = await request(app)
    .post(`/api/v1/experiments/${experimentId}/explanations`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Explanation One — Analogy',
      content: 'UNIQUE_MARKER_EXPLANATION_ALPHA: Light slows down like wheels entering mud.',
      examples: ['Straw appearing bent in water'],
      analogies: ['Car wheels hitting mud at an angle'],
      teachingMethod: 'Analogy first',
      sequence: 1,
    });

  const exp2 = await request(app)
    .post(`/api/v1/experiments/${experimentId}/explanations`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Explanation Two — Formal Law',
      content: 'UNIQUE_MARKER_EXPLANATION_BETA: Snell law relates n1*sin(theta1) = n2*sin(theta2).',
      examples: [],
      analogies: [],
      teachingMethod: 'Formal mathematical definition',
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
  ]);

  config = loadConfig(
    {
      NODE_ENV: 'test',
      AI_PROVIDER_MODE: 'mock',
      GROK_MODEL: 'grok-3-mini',
      RUN_WORKER_CONCURRENCY: '2',
      AUTH_JWT_SECRET: 'test-secret-for-phase-4-simulation-engine-tests-123456',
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
  ]);
});

describe('Phase 4 Backend — AI Provider Adapter, Env Guardrails & Redaction (P4-TEST-01)', () => {
  it('enforces server-side GROK_API_KEY when AI_PROVIDER_MODE=grok and rejects placeholder key', () => {
    expect(() =>
      loadConfig(
        {
          NODE_ENV: 'test',
          AI_PROVIDER_MODE: 'grok',
          GROK_API_KEY: '',
        },
        { requireDb: false }
      )
    ).toThrow(/GROK_API_KEY is required/i);

    expect(() =>
      loadConfig(
        {
          NODE_ENV: 'test',
          AI_PROVIDER_MODE: 'grok',
          GROK_API_KEY: 'your_grok_api_key_here',
        },
        { requireDb: false }
      )
    ).toThrow(/GROK_API_KEY is required/i);

    const valid = loadConfig(
      {
        NODE_ENV: 'test',
        AI_PROVIDER_MODE: 'grok',
        GROK_API_KEY: 'xai-synthetic-test-key-value-999999',
        GROK_MODEL: 'grok-3-mini',
      },
      { requireDb: false }
    );
    expect(valid.ai.mode).toBe('grok');
    expect(valid.ai.grokModel).toBe('grok-3-mini');
    expect(valid.worker.inlineEnabled).toBe(true);

    const separateWorkerConfig = loadConfig(
      {
        NODE_ENV: 'test',
        AI_PROVIDER_MODE: 'mock',
        ENABLE_INLINE_WORKER: 'false',
      },
      { requireDb: false }
    );
    expect(separateWorkerConfig.worker.inlineEnabled).toBe(false);
  });

  it('handles Grok success, timeout (504), rate-limit (429), unavailable (503), malformed JSON, schema-invalid (502), size bounds & log redaction', async () => {
    const loggedEntries = [];
    const logger = createLogger({ sink: (entry) => loggedEntries.push(entry) });
    const simpleSchema = z.object({ answer: z.string().min(1) });
    const fakeSecretKey = 'xai-super-secret-do-not-log-1234567890';
    const noSleep = async () => {};

    // 1. Success (with fenced JSON)
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'grok-3-mini',
        choices: [{ message: { content: '```json\n{"answer":"grounded"}\n```' } }],
        usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
      }),
    });
    const okService = createAiProviderService({
      config: { ai: { maxInputChars: 1000, maxOutputTokens: 512 } },
      logger,
      adapter: createGrokAdapter({
        apiKey: fakeSecretKey,
        model: 'grok-3-mini',
        maxRetries: 0,
        fetchImpl: okFetch,
        sleepImpl: noSleep,
      }),
    });
    const okResult = await okService.generateStructured({
      operation: 'test_ok',
      systemPrompt: 'Secret prompt context',
      userPrompt: 'User payload',
      schema: simpleSchema,
      contextMetadata: { runId: 'run-1', grokApiKey: fakeSecretKey },
    });
    expect(okResult.data).toEqual({ answer: 'grounded' });
    expect(okResult.metadata.provider).toBe('grok');
    expect(okResult.metadata.usage.totalTokens).toBe(150);

    // 2. Timeout -> 504 AI_PROVIDER_TIMEOUT
    const timeoutFetch = vi.fn().mockRejectedValue(
      Object.assign(new Error('Aborted'), { name: 'AbortError' })
    );
    const timeoutService = createAiProviderService({
      logger,
      adapter: createGrokAdapter({
        apiKey: fakeSecretKey,
        model: 'grok-3-mini',
        maxRetries: 1,
        fetchImpl: timeoutFetch,
        sleepImpl: noSleep,
      }),
    });
    await expect(
      timeoutService.generateStructured({
        operation: 'test_timeout',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: simpleSchema,
      })
    ).rejects.toMatchObject({ status: 504, code: ErrorCodes.AI_PROVIDER_TIMEOUT });
    expect(timeoutFetch).toHaveBeenCalledTimes(2); // 1 initial + 1 retry

    // 3. Rate limit -> 429 RATE_LIMITED
    const rateLimitService = createAiProviderService({
      logger,
      adapter: createGrokAdapter({
        apiKey: fakeSecretKey,
        model: 'grok-3-mini',
        maxRetries: 0,
        fetchImpl: vi.fn().mockResolvedValue({ ok: false, status: 429 }),
        sleepImpl: noSleep,
      }),
    });
    await expect(
      rateLimitService.generateStructured({
        operation: 'test_rate_limit',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: simpleSchema,
      })
    ).rejects.toMatchObject({ status: 429, code: ErrorCodes.RATE_LIMITED });

    // 4. Unavailable -> 503 AI_PROVIDER_UNAVAILABLE
    const unavailableService = createAiProviderService({
      logger,
      adapter: createGrokAdapter({
        apiKey: fakeSecretKey,
        model: 'grok-3-mini',
        maxRetries: 0,
        fetchImpl: vi.fn().mockResolvedValue({ ok: false, status: 503 }),
        sleepImpl: noSleep,
      }),
    });
    await expect(
      unavailableService.generateStructured({
        operation: 'test_unavailable',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: simpleSchema,
      })
    ).rejects.toMatchObject({ status: 503, code: ErrorCodes.AI_PROVIDER_UNAVAILABLE });

    // 5. Malformed JSON -> 502 AI_PROVIDER_ERROR
    const malformedService = createAiProviderService({
      logger,
      adapter: createGrokAdapter({
        apiKey: fakeSecretKey,
        model: 'grok-3-mini',
        maxRetries: 0,
        fetchImpl: vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{ message: { content: 'NOT VALID JSON {' } }],
          }),
        }),
        sleepImpl: noSleep,
      }),
    });
    await expect(
      malformedService.generateStructured({
        operation: 'test_malformed',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: simpleSchema,
      })
    ).rejects.toMatchObject({ status: 502, code: ErrorCodes.AI_PROVIDER_ERROR });

    // 6. Schema-invalid JSON -> 502 AI_PROVIDER_ERROR
    const schemaInvalidService = createAiProviderService({
      logger,
      adapter: createGrokAdapter({
        apiKey: fakeSecretKey,
        model: 'grok-3-mini',
        maxRetries: 0,
        fetchImpl: vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{ message: { content: '{"wrongField": 123}' } }],
          }),
        }),
        sleepImpl: noSleep,
      }),
    });
    await expect(
      schemaInvalidService.generateStructured({
        operation: 'test_schema_invalid',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: simpleSchema,
      })
    ).rejects.toMatchObject({ status: 502, code: ErrorCodes.AI_PROVIDER_ERROR });

    // 7. Input size bound enforcement -> 502 AI_PROVIDER_ERROR before calling adapter
    const boundedFetch = vi.fn();
    const boundedService = createAiProviderService({
      config: { ai: { maxInputChars: 50, maxOutputTokens: 256 } },
      logger,
      adapter: createGrokAdapter({
        apiKey: fakeSecretKey,
        model: 'grok-3-mini',
        fetchImpl: boundedFetch,
      }),
    });
    await expect(
      boundedService.generateStructured({
        operation: 'test_oversized',
        systemPrompt: 'A'.repeat(40),
        userPrompt: 'B'.repeat(40),
        schema: simpleSchema,
      })
    ).rejects.toMatchObject({ status: 502, code: ErrorCodes.AI_PROVIDER_ERROR });
    expect(boundedFetch).not.toHaveBeenCalled();

    // 8. Secret & prompt redaction verification across all emitted logs
    const serializedLogs = JSON.stringify(loggedEntries);
    expect(serializedLogs).not.toContain(fakeSecretKey);
    expect(serializedLogs).not.toContain('Secret prompt context');
  });
});

describe('Phase 4 Backend — Simulation Isolation, Baseline Reset & Safe Caching (P4-TEST-02)', () => {
  it('executes Stages 1–3 with isolated per-pair baselines, no cross-explanation leakage, no premature Completed status, and exact-match Stage 1 cache reuse', async () => {
    const teacher = await registerAndLogin('sim-isolation@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId, explanations } = await setupConfiguredExperiment(teacher.token, learners);

    // Start Run #1
    const startRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(startRes.status).toBe(202);
    const runId1 = startRes.body.data.id;

    // Spy adapter wrapping deterministic mock adapter to inspect every prompt context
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
      enableAssessment: false,
    });
    const workerLoop = createRunWorkerLoop({
      runOrchestrator: runtime.runOrchestrator,
      config,
      workerId: 'test-worker-1',
    });

    const cycle = await workerLoop.runOneCycle();
    expect(cycle.claimed).toBe(true);
    expect(cycle.runId).toBe(runId1);
    expect(cycle.outcome.simulatingCompleted).toBe(true);
    expect(cycle.outcome.totalPairs).toBe(4);

    // Verify 1 concept_analysis call + 4 isolated learner_simulation calls
    const stage1Calls = capturedCalls.filter((c) => c.operation === 'concept_analysis');
    const stage3Calls = capturedCalls.filter((c) => c.operation === 'learner_simulation');
    expect(stage1Calls).toHaveLength(1);
    expect(stage3Calls).toHaveLength(4);

    // Verify strict cross-explanation context isolation in every Stage 3 provider prompt
    for (const call of stage3Calls) {
      const hasAlpha = call.userPrompt.includes('UNIQUE_MARKER_EXPLANATION_ALPHA');
      const hasBeta = call.userPrompt.includes('UNIQUE_MARKER_EXPLANATION_BETA');
      expect(hasAlpha !== hasBeta).toBe(true); // Exactly one explanation per simulation call
    }

    // Verify persisted ExperimentRuns state (P4-DEC-03: must NOT falsely become Completed)
    const run1Doc = await ExperimentRunModel.findById(runId1).lean();
    expect(run1Doc.status).toBe('Simulating');
    expect(run1Doc.currentStage).toBe('Simulating');
    expect(run1Doc.completedAt).toBeNull();
    expect(run1Doc.stageCheckpoints.initializingCompletedAt).toBeTruthy();
    expect(run1Doc.stageCheckpoints.simulatingCompletedAt).toBeTruthy();
    expect(run1Doc.conceptAnalysis.keyIdeas.length).toBeGreaterThan(0);
    expect(run1Doc.conceptAnalysis.reusedFromCache).toBe(false);

    // Verify API GET /runs/:runId/status reflects real persisted stage & no fake progress fields
    const statusRes = await request(app)
      .get(`/api/v1/runs/${runId1}/status`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('Simulating');
    expect(statusRes.body.data.currentStage).toBe('Simulating');
    expect(statusRes.body.data.completedAt).toBeNull();
    expect(statusRes.body.data).not.toHaveProperty('progressPercent');

    // Verify 4 independent Simulations persisted with reset baselines and generation metadata
    const simDocs = await SimulationModel.find({ experimentRunId: runId1 }).lean();
    expect(simDocs).toHaveLength(4);
    for (const sim of simDocs) {
      expect(sim.status).toBe('Completed');
      expect(sim.initialState.baselineReset).toBe(true);
      expect(sim.initialState.priorExplanationExposure).toBe(false);
      expect(sim.learningProcess.length).toBeGreaterThan(0);
      expect(sim.simulationOutput.groundedRationale).toBeTruthy();
      expect(sim.generationMetadata.model).toBe('grok-3-mini');
    }

    // Verify learner profiles in VirtualLearners remained completely unchanged
    const learnersAfter = await VirtualLearnerModel.find({
      _id: { $in: learners.map((l) => l._id) },
    }).lean();
    expect(learnersAfter).toHaveLength(2);
    expect(learnersAfter.map((l) => l.cognitiveProfile).sort()).toEqual([
      'Analogy learner',
      'Stepwise reasoner',
    ]);

    // Verify exact-match Stage 1 cache reuse on a second run with identical snapshots
    // Mark run 1 Completed only in DB fixture so partial unique active index permits Run #2
    await ExperimentRunModel.updateOne(
      { _id: runId1 },
      { $set: { status: 'Completed', currentStage: 'Completed', completedAt: new Date() } }
    );
    await ExperimentModel.updateOne({ _id: experimentId }, { $set: { status: 'Completed' } });

    const startRes2 = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(startRes2.status).toBe(202);
    const runId2 = startRes2.body.data.id;

    capturedCalls.length = 0;
    const cycle2 = await workerLoop.runOneCycle();
    expect(cycle2.claimed).toBe(true);
    expect(cycle2.runId).toBe(runId2);

    // Stage 1 reused exact persisted analysis (0 new concept_analysis calls); Stage 3 ran 4 fresh pairs
    expect(capturedCalls.filter((c) => c.operation === 'concept_analysis')).toHaveLength(0);
    expect(capturedCalls.filter((c) => c.operation === 'learner_simulation')).toHaveLength(4);
    const run2Doc = await ExperimentRunModel.findById(runId2).lean();
    expect(run2Doc.conceptAnalysis.reusedFromCache).toBe(true);
    expect(explanations).toHaveLength(2);
  });
});

describe('Phase 4 Backend — Partial Failure Persistence, Retry/Resume, Ownership & Lease Recovery (P4-TEST-03)', () => {
  it('retains completed simulations on mid-run failure and resumes only incomplete pairs via POST /runs/:runId/retry', async () => {
    const teacherA = await registerAndLogin('retry-owner@example.test');
    const teacherB = await registerAndLogin('retry-other@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId } = await setupConfiguredExperiment(teacherA.token, learners);

    const startRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(startRes.status).toBe(202);
    const runId = startRes.body.data.id;

    // Retrying while Ready (non-Failed) must return 409 INVALID_STATE
    const prematureRetry = await request(app)
      .post(`/api/v1/runs/${runId}/retry`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(prematureRetry.status).toBe(409);
    expect(prematureRetry.body.error.code).toBe('INVALID_STATE');

    // Configure adapter to fail on the 3rd Stage 3 simulation call with 504 timeout
    const baseMock = createMockAdapter({ model: 'grok-3-mini' });
    let simCallCounter = 0;
    let analysisCallCounter = 0;
    let shouldFailThirdPair = true;

    const flakyAdapter = {
      providerName: baseMock.providerName,
      modelName: baseMock.modelName,
      async generateJson(params) {
        if (params.operation === 'concept_analysis') {
          analysisCallCounter += 1;
          return baseMock.generateJson(params);
        }
        simCallCounter += 1;
        if (shouldFailThirdPair && simCallCounter === 3) {
          throw aiProviderTimeoutError();
        }
        return baseMock.generateJson(params);
      },
    };

    // Use concurrency=1 so pair execution order is deterministic for partial failure assertion
    const sequentialConfig = {
      ...config,
      worker: { ...config.worker, concurrency: 1 },
    };
    const runtime = buildRunProcessingRuntime({
      config: sequentialConfig,
      aiAdapter: flakyAdapter,
      enableAssessment: false,
    });

    const firstOutcome = await runtime.runOrchestrator.processRun(runId, {
      workerId: 'test-worker-flaky',
    });
    expect(firstOutcome.status).toBe('Failed');
    expect(firstOutcome.failedStage).toBe('Simulating');
    expect(firstOutcome.errorCode).toBe(ErrorCodes.AI_PROVIDER_TIMEOUT);

    // Verify 2 pairs were persisted as Completed and 1 Failed (partial progress preserved!)
    const completedBeforeRetry = await SimulationModel.countDocuments({
      experimentRunId: runId,
      status: 'Completed',
    });
    expect(completedBeforeRetry).toBe(2);

    // User disconnects and checks status later
    const failedStatusRes = await request(app)
      .get(`/api/v1/runs/${runId}/status`)
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(failedStatusRes.status).toBe(200);
    expect(failedStatusRes.body.data.status).toBe('Failed');
    expect(failedStatusRes.body.data.currentStage).toBe('Simulating');
    expect(failedStatusRes.body.data.error).toMatch(/timed out/i);

    // Ownership check: Teacher B cannot retry Teacher A's run (404 NOT_FOUND)
    const foreignRetry = await request(app)
      .post(`/api/v1/runs/${runId}/retry`)
      .set('Authorization', `Bearer ${teacherB.token}`)
      .send({});
    expect(foreignRetry.status).toBe(404);
    expect(foreignRetry.body.error.code).toBe('NOT_FOUND');

    // Validation check: unknown fields in retry body rejected (400 VALIDATION_ERROR)
    const badRetryBody = await request(app)
      .post(`/api/v1/runs/${runId}/retry`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ unexpected: true });
    expect(badRetryBody.status).toBe(400);
    expect(badRetryBody.body.error.code).toBe('VALIDATION_ERROR');

    // Owner retries failed run -> 202 Accepted
    const retryRes = await request(app)
      .post(`/api/v1/runs/${runId}/retry`)
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({});
    expect(retryRes.status).toBe(202);
    expect(retryRes.body.data.status).toBe('Ready');
    expect(retryRes.body.data.error).toBeNull();
    expect(enqueuedJobs.some((j) => j.runId === runId && j.isRetry === true)).toBe(true);

    // Resume processing: provider recovered
    shouldFailThirdPair = false;
    const prevAnalysisCalls = analysisCallCounter;
    const prevSimCalls = simCallCounter;

    const resumeOutcome = await runtime.runOrchestrator.processRun(runId, {
      workerId: 'test-worker-resume',
    });
    expect(resumeOutcome.simulatingCompleted).toBe(true);

    // Crucial verification: Stage 1 was NOT repeated (0 new calls), and ONLY the 2 incomplete pairs ran!
    expect(analysisCallCounter).toBe(prevAnalysisCalls);
    expect(simCallCounter - prevSimCalls).toBe(2);

    const completedAfterRetry = await SimulationModel.countDocuments({
      experimentRunId: runId,
      status: 'Completed',
    });
    expect(completedAfterRetry).toBe(4);
  });

  it('reclaims and finishes a run left with an expired worker lease after a simulated worker crash', async () => {
    const teacher = await registerAndLogin('crash-recovery@example.test');
    const learners = await createSyntheticLearnerFixtures();
    const { experimentId } = await setupConfiguredExperiment(teacher.token, learners);

    const startRes = await request(app)
      .post(`/api/v1/experiments/${experimentId}/runs`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    const runId = startRes.body.data.id;

    // Simulate a crashed worker holding an expired lease in Initializing
    await ExperimentRunModel.updateOne(
      { _id: runId },
      {
        $set: {
          status: 'Initializing',
          currentStage: 'Initializing',
          workerLease: {
            workerId: 'dead-worker-99',
            lockedAt: new Date(Date.now() - 300000),
            expiresAt: new Date(Date.now() - 60000),
          },
        },
      }
    );

    const runtime = buildRunProcessingRuntime({ config, enableAssessment: false });
    const workerLoop = createRunWorkerLoop({
      runOrchestrator: runtime.runOrchestrator,
      config,
      workerId: 'recovery-worker-2',
    });

    const cycle = await workerLoop.runOneCycle();
    expect(cycle.claimed).toBe(true);
    expect(cycle.runId).toBe(runId);
    expect(cycle.outcome.simulatingCompleted).toBe(true);

    const completedCount = await SimulationModel.countDocuments({
      experimentRunId: runId,
      status: 'Completed',
    });
    expect(completedCount).toBe(4);
  });
});
