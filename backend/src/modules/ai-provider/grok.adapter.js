import {
  AppError,
  ErrorCodes,
  aiProviderError,
  aiProviderTimeoutError,
  aiProviderUnavailableError,
  rateLimitedError,
} from '../../shared/errors/app-error.js';

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJsonContent(rawText) {
  if (typeof rawText !== 'string') {
    throw aiProviderError();
  }
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw aiProviderError();
  }

  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    throw aiProviderError();
  }
}

function isTransientFailure(error) {
  if (!(error instanceof AppError)) {
    return false;
  }
  return (
    error.code === ErrorCodes.AI_PROVIDER_TIMEOUT ||
    error.code === ErrorCodes.AI_PROVIDER_UNAVAILABLE ||
    error.code === ErrorCodes.RATE_LIMITED
  );
}

export function createGrokAdapter(options = {}) {
  return createChatAdapter({ ...options, provider: 'grok' });
}

export function createGroqAdapter(options = {}) {
  return createChatAdapter({
    ...options,
    provider: 'groq',
    baseUrl: 'https://api.groq.com/openai/v1',
  });
}

function createChatAdapter({
  provider,
  apiKey,
  model,
  baseUrl = 'https://api.x.ai/v1',
  timeoutMs = 30000,
  maxRetries = 2,
  maxOutputTokens = 2048,
  fetchImpl = fetch,
  sleepImpl = defaultSleep,
} = {}) {
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

  async function callOnce({ systemPrompt, userPrompt, temperature, maxTokens, jsonSchema }) {
    if (!apiKey) {
      throw aiProviderUnavailableError('AI provider credentials are not configured on the server.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature,
          ...(provider === 'groq' ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
          ...(provider === 'groq' && model.startsWith('openai/gpt-oss-')
            ? { reasoning_effort: 'low', include_reasoning: false }
            : {}),
          response_format: provider === 'groq' && jsonSchema && /^openai\/gpt-oss-(20|120)b$/.test(model)
            ? { type: 'json_schema', json_schema: { name: 'response', strict: true, schema: jsonSchema } }
            : { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (response.status === 429) {
        const error = rateLimitedError('AI provider usage limit reached. Please retry later.');
        const seconds = Number(response.headers?.get('retry-after'));
        if (provider === 'groq' && Number.isFinite(seconds) && seconds > 0) {
          error.retryAfterMs = Math.ceil(seconds * 1000);
        }
        throw error;
      }
      if (response.status === 401 || response.status === 403) {
        throw aiProviderUnavailableError('AI provider authentication is unavailable.');
      }
      if (response.status === 503 || response.status === 502 || response.status === 500) {
        throw aiProviderUnavailableError();
      }
      if (response.status === 504) {
        throw aiProviderTimeoutError();
      }
      if (!response.ok) {
        throw aiProviderError();
      }

      let body;
      try {
        body = await response.json();
      } catch {
        throw aiProviderError();
      }

      const content = body?.choices?.[0]?.message?.content;
      const parsed = extractJsonContent(content);

      return {
        data: parsed,
        metadata: {
          provider,
          model: typeof body?.model === 'string' && body.model ? body.model : model,
          generationSettings: {
            temperature,
            maxOutputTokens: maxTokens,
          },
          usage: {
            promptTokens: body?.usage?.prompt_tokens ?? null,
            completionTokens: body?.usage?.completion_tokens ?? null,
            totalTokens: body?.usage?.total_tokens ?? null,
          },
        },
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      if (error?.name === 'AbortError' || error?.code === 'ABORT_ERR') {
        throw aiProviderTimeoutError();
      }
      throw aiProviderUnavailableError();
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    providerName: provider,
    modelName: model,
    async generateJson({ systemPrompt, userPrompt, temperature = 0.2, maxTokens = maxOutputTokens, jsonSchema }) {
      const effectiveMaxTokens = Math.min(maxTokens, maxOutputTokens);
      let attempt = 0;

      while (true) {
        try {
          return await callOnce({
            systemPrompt,
            userPrompt,
            temperature,
            maxTokens: effectiveMaxTokens,
            jsonSchema,
          });
        } catch (error) {
          if (attempt < maxRetries && isTransientFailure(error)) {
            attempt += 1;
            const backoffMs = Math.min(200 * 2 ** (attempt - 1), 2000);
            // Long quota resets should return to the caller instead of blocking the worker.
            if (error.retryAfterMs > 60000) throw error;
            await sleepImpl(Math.max(backoffMs, error.retryAfterMs ?? 0));
            continue;
          }
          throw error;
        }
      }
    },
  };
}
