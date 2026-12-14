import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { loadConfig } from '../src/config/env.js';
import { redactValue } from '../src/infrastructure/logging/logger.js';
import { createAiProviderService } from '../src/modules/ai-provider/ai-provider.service.js';
import { createGroqAdapter } from '../src/modules/ai-provider/grok.adapter.js';
import { assessmentGradingOutputSchema, gradingJsonSchema } from '../src/modules/assessments/assessment.schemas.js';

const configFor = (key) => loadConfig({
  NODE_ENV: 'test',
  AI_PROVIDER_MODE: 'groq',
  GROQ_API_KEY: key,
}, { requireDb: false });

afterEach(() => vi.unstubAllGlobals());

const splitConfig = (overrides = {}) => loadConfig({
  NODE_ENV: 'test',
  AI_PROVIDER_MODE: 'groq',
  GROQ_API_KEY: 'unused-fixture',
  GROQ_API_KEY_1: 'fixture-one',
  GROQ_API_KEY_2: 'fixture-two',
  GROQ_API_KEY_3: 'fixture-three',
  ...overrides,
}, { requireDb: false });

it.each(['', '   ', 'fixture-one', 'your_groq_api_key_here'])('rejects incomplete or duplicate routing (%s)', key => {
  expect(() => splitConfig({ GROQ_API_KEY_2: key })).toThrow('three distinct keys');
});

it('routes concurrent operations to fixed organizations and keeps retries on the assigned key', async () => {
  const config = splitConfig();
  const routes = {
    concept_analysis: 1, learner_simulation: 1, suggest_explanation: 1, improve_explanation: 1,
    assessment_generation: 2, learner_answer_simulation: 2,
    assessment_grading: 3, report_analysis: 3,
  };
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockImplementation(async () => Response.json({ choices: [{ message: { content: '{}' } }] }));
  vi.stubGlobal('fetch', fetchMock);
  const service = createAiProviderService({ config });
  const generate = operation => service.generateStructured({
    operation, systemPrompt: 'Return JSON', userPrompt: operation, schema: z.object({}),
  });
  await Promise.all(Object.keys(routes).map(generate));
  await expect(generate('unknown')).rejects.toMatchObject({ code: 'AI_PROVIDER_UNAVAILABLE' });
  expect(fetchMock).toHaveBeenCalledTimes(9);
  for (const [, options] of fetchMock.mock.calls) {
    const operation = JSON.parse(options.body).messages[1].content;
    const expected = config.ai.groqApiKeys[routes[operation] - 1];
    expect(options.headers.Authorization).toBe(`Bearer ${expected}`);
  }
});

it('requests one strict grade object and still rejects an array of partial grades', async () => {
  const fetchMock = vi.fn(async () => Response.json({
    choices: [{ message: { content: '[{"scores":{}}]' } }],
  }));
  vi.stubGlobal('fetch', fetchMock);
  const service = createAiProviderService({ config: configFor('test-fixture') });
  await expect(service.generateStructured({
    operation: 'assessment_grading',
    systemPrompt: 'Return JSON.',
    userPrompt: 'Grade answers.',
    schema: assessmentGradingOutputSchema,
    jsonSchema: gradingJsonSchema,
  })).rejects.toMatchObject({ code: 'AI_PROVIDER_ERROR' });
  const format = JSON.parse(fetchMock.mock.calls[0][1].body).response_format;
  expect(format.type).toBe('json_schema');
  expect(format.json_schema.strict).toBe(true);
  expect(format.json_schema.schema.required).toEqual(['scores', 'feedback']);
});

it('waits for the Groq quota reset before retrying a throttled request', async () => {
  const sleepImpl = vi.fn();
  const fetchImpl = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'retry-after': '12' } }))
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: '{}' } }] }));
  const adapter = createGroqAdapter({ apiKey: 'test-fixture', model: 'test', fetchImpl, sleepImpl });
  await adapter.generateJson({ systemPrompt: 'Return JSON', userPrompt: 'Empty object' });
  expect(sleepImpl).toHaveBeenCalledWith(12000);
  expect(fetchImpl).toHaveBeenCalledTimes(2);
});

it('redacts Groq credentials in error text', () => {
  expect(redactValue('invalid gsk_test_fixture')).toBe('invalid gsk_[REDACTED]');
});

it.each([undefined, ' ', 'your_groq_api_key_here'])('rejects missing Groq credentials (%s)', key => {
  expect(() => configFor(key)).toThrow('GROQ_API_KEY is required');
});

it('routes Groq JSON requests independently of Grok and records provider identity', async () => {
  const config = configFor('test-fixture');
  const fetchMock = vi.fn(async () => Response.json({
    choices: [{ message: { content: JSON.stringify({ sum: 5 }) } }],
  }));
  vi.stubGlobal('fetch', fetchMock);
  const service = createAiProviderService({ config });
  const result = await service.generateStructured({
    operation: 'probe',
    systemPrompt: 'Return JSON.',
    userPrompt: 'Add 2 and 3.',
    schema: z.object({ sum: z.literal(5) }),
  });
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
  expect(options.headers.Authorization).toBe(`Bearer ${config.ai.groqApiKey}`);
  expect(JSON.parse(options.body)).toMatchObject({
    model: config.ai.groqModel,
    response_format: { type: 'json_object' },
    max_completion_tokens: config.ai.maxOutputTokens,
  });
  expect(result.metadata).toMatchObject({ provider: 'groq', model: config.ai.groqModel });
  expect(service.getProviderIdentity()).toEqual({ provider: 'groq', model: config.ai.groqModel });
});
