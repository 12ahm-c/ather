import { AppError, ErrorCodes, aiProviderError } from '../../shared/errors/app-error.js';
import { createGrokAdapter } from './grok.adapter.js';
import { createMockAdapter } from './mock.adapter.js';

export function createAiProviderService({ config, logger, adapter } = {}) {
  const aiConfig = config?.ai ?? {
    mode: 'mock',
    grokApiKey: '',
    grokModel: 'grok-3-mini',
    grokApiBaseUrl: 'https://api.x.ai/v1',
    timeoutMs: 30000,
    maxRetries: 2,
    maxInputChars: 32000,
    maxOutputTokens: 2048,
  };

  const activeAdapter =
    adapter ??
    (aiConfig.mode === 'grok'
      ? createGrokAdapter({
          apiKey: aiConfig.grokApiKey,
          model: aiConfig.grokModel,
          baseUrl: aiConfig.grokApiBaseUrl,
          timeoutMs: aiConfig.timeoutMs,
          maxRetries: aiConfig.maxRetries,
          maxOutputTokens: aiConfig.maxOutputTokens,
        })
      : createMockAdapter({
          model: aiConfig.grokModel || 'mock-deterministic-v1',
        }));

  const maxInputChars = aiConfig.maxInputChars ?? 32000;
  const defaultMaxOutputTokens = aiConfig.maxOutputTokens ?? 2048;

  return {
    getProviderIdentity() {
      return {
        provider: activeAdapter.providerName ?? aiConfig.mode ?? 'unknown',
        model: activeAdapter.modelName ?? aiConfig.grokModel ?? 'unknown',
      };
    },

    async generateStructured({
      operation,
      systemPrompt,
      userPrompt,
      schema,
      promptVersion = 'v1',
      temperature = 0.2,
      maxOutputTokens = defaultMaxOutputTokens,
      contextMetadata = {},
      mockInput,
    }) {
      const startedAt = Date.now();
      const inputChars = (systemPrompt?.length ?? 0) + (userPrompt?.length ?? 0);

      if (inputChars > maxInputChars) {
        logger?.warn('ai.input_limit_exceeded', {
          operation,
          inputChars,
          maxInputChars,
          ...contextMetadata,
        });
        throw aiProviderError('AI request input exceeds configured size limits.');
      }

      const effectiveMaxTokens = Math.min(maxOutputTokens, defaultMaxOutputTokens);

      try {
        const result = await activeAdapter.generateJson({
          operation,
          systemPrompt,
          userPrompt,
          temperature,
          maxTokens: effectiveMaxTokens,
          mockInput,
        });

        const parsed = schema.safeParse(result?.data);
        if (!parsed.success) {
          logger?.error('ai.schema_validation_failed', {
            operation,
            provider: result?.metadata?.provider ?? activeAdapter.providerName,
            model: result?.metadata?.model ?? activeAdapter.modelName,
            durationMs: Date.now() - startedAt,
            issuePaths: parsed.error.issues.slice(0, 10).map((issue) => issue.path.join('.')),
            ...contextMetadata,
          });
          throw aiProviderError();
        }

        const metadata = {
          provider: result?.metadata?.provider ?? activeAdapter.providerName ?? 'unknown',
          model: result?.metadata?.model ?? activeAdapter.modelName ?? 'unknown',
          promptVersion,
          generationSettings: {
            temperature,
            maxOutputTokens: effectiveMaxTokens,
            ...(result?.metadata?.generationSettings ?? {}),
          },
          usage: {
            promptTokens: result?.metadata?.usage?.promptTokens ?? null,
            completionTokens: result?.metadata?.usage?.completionTokens ?? null,
            totalTokens: result?.metadata?.usage?.totalTokens ?? null,
          },
        };

        logger?.info('ai.call_succeeded', {
          operation,
          provider: metadata.provider,
          model: metadata.model,
          promptVersion,
          durationMs: Date.now() - startedAt,
          usage: metadata.usage,
          ...contextMetadata,
        });

        return {
          data: parsed.data,
          metadata,
        };
      } catch (error) {
        const errorCode = error instanceof AppError ? error.code : ErrorCodes.AI_PROVIDER_ERROR;
        logger?.error('ai.call_failed', {
          operation,
          provider: activeAdapter.providerName,
          model: activeAdapter.modelName,
          durationMs: Date.now() - startedAt,
          errorCode,
          ...contextMetadata,
        });

        if (error instanceof AppError) {
          throw error;
        }
        throw aiProviderError();
      }
    },
  };
}
