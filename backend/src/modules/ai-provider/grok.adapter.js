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

export function createGrokAdapter({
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

  async function callOnce({ systemPrompt, userPrompt, temperature, maxTokens }) {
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
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (response.status === 429) {
        throw rateLimitedError('AI provider usage limit reached. Please retry later.');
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
          provider: 'grok',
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
    providerName: 'grok',
    modelName: model,
    async generateJson({ systemPrompt, userPrompt, temperature = 0.2, maxTokens = maxOutputTokens }) {
      const effectiveMaxTokens = Math.min(maxTokens, maxOutputTokens);
      let attempt = 0;

      while (true) {
        try {
          return await callOnce({
            systemPrompt,
            userPrompt,
            temperature,
            maxTokens: effectiveMaxTokens,
          });
        } catch (error) {
          if (attempt < maxRetries && isTransientFailure(error)) {
            attempt += 1;
            const backoffMs = Math.min(200 * 2 ** (attempt - 1), 2000);
            await sleepImpl(backoffMs);
            continue;
          }
          throw error;
        }
      }
    },
  };
}
