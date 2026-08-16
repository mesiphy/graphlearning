import type { RequestUrlParam, RequestUrlResponse } from "obsidian";
import { z } from "zod";

import type {
  DeepSeekChatInput,
  DeepSeekChatResult,
  DeepSeekClient,
} from "../../application/ports/deepseek-client";
import type { SecretProvider } from "../../application/ports/secret-provider";
import { DeepSeekError, mapHttpError } from "./deepseek-errors";
import {
  NOOP_DEEPSEEK_LOGGER,
  durationBucket,
  type DeepSeekLogger,
} from "./deepseek-logger";
import {
  DEFAULT_RETRY_POLICY,
  executeWithRetry,
  type RetryPolicy,
} from "./deepseek-retry";
import {
  DeepSeekApiResponseSchema,
  DeepSeekChatInputSchema,
  type ValidatedDeepSeekChatInput,
} from "./deepseek-types";

export const DEEPSEEK_CHAT_COMPLETIONS_URL = "https://api.deepseek.com/chat/completions";

const apiKeySchema = z.string().trim().min(1).max(512);

export type RequestExecutor = (
  parameters: RequestUrlParam,
) => Promise<RequestUrlResponse>;

interface RequestUrlDeepSeekClientOptions {
  requestExecutor: RequestExecutor;
  secretProvider: SecretProvider;
  timeoutMs: number;
  retryPolicy?: RetryPolicy;
  logger?: DeepSeekLogger;
  createRequestId?: () => string;
  now?: () => number;
}

export class RequestUrlDeepSeekClient implements DeepSeekClient {
  private readonly requestExecutor: RequestExecutor;
  private readonly secretProvider: SecretProvider;
  private readonly timeoutMs: number;
  private readonly retryPolicy: RetryPolicy;
  private readonly logger: DeepSeekLogger;
  private readonly createRequestId: () => string;
  private readonly now: () => number;

  constructor(options: RequestUrlDeepSeekClientOptions) {
    this.requestExecutor = options.requestExecutor;
    this.secretProvider = options.secretProvider;
    this.timeoutMs = Math.max(5_000, Math.min(120_000, options.timeoutMs));
    this.retryPolicy = options.retryPolicy ?? DEFAULT_RETRY_POLICY;
    this.logger = options.logger ?? NOOP_DEEPSEEK_LOGGER;
    this.createRequestId = options.createRequestId ?? (() => crypto.randomUUID());
    this.now = options.now ?? (() => Date.now());
  }

  async chat(input: DeepSeekChatInput): Promise<DeepSeekChatResult> {
    const requestId = this.createRequestId();
    const startedAt = this.now();
    const validatedInput = this.validateInput(input, requestId);
    const apiKey = this.getApiKey(requestId);
    let attempts = 0;

    try {
      const result = await executeWithRetry(
        async (attempt) => {
          attempts = attempt;
          return this.executeRequest(validatedInput, apiKey, requestId);
        },
        (error) => error instanceof DeepSeekError && error.retryable,
        (event) => {
          if (!(event.error instanceof DeepSeekError)) return;
          this.logger.record({
            type: "request_retry",
            requestId,
            failedAttempt: event.failedAttempt,
            nextAttempt: event.nextAttempt,
            delayMs: event.delayMs,
            code: event.error.code,
            status: event.error.status,
          });
        },
        this.retryPolicy,
      );

      this.logger.record({
        type: "request_succeeded",
        requestId,
        attempts,
        duration: durationBucket(this.now() - startedAt),
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
      });
      return result;
    } catch (error) {
      const safeError =
        error instanceof DeepSeekError
          ? error
          : new DeepSeekError("unknown", "The DeepSeek request failed unexpectedly.", {
              requestId,
            });
      this.logger.record({
        type: "request_failed",
        requestId,
        attempts,
        duration: durationBucket(this.now() - startedAt),
        code: safeError.code,
        status: safeError.status,
      });
      throw safeError;
    }
  }

  private validateInput(
    input: DeepSeekChatInput,
    requestId: string,
  ): ValidatedDeepSeekChatInput {
    const result = DeepSeekChatInputSchema.safeParse(input);
    if (!result.success) {
      throw new DeepSeekError(
        "invalid_parameters",
        "The DeepSeek request parameters are invalid.",
        { requestId },
      );
    }

    return result.data;
  }

  private getApiKey(requestId: string): string {
    let secret: string | null;
    try {
      secret = this.secretProvider.getApiKey();
    } catch {
      throw new DeepSeekError(
        "unknown",
        "The configured DeepSeek secret could not be read.",
        { requestId },
      );
    }

    const result = apiKeySchema.safeParse(secret);
    if (!result.success) {
      throw new DeepSeekError("missing_api_key", "No DeepSeek API key is configured.", {
        requestId,
      });
    }

    return result.data;
  }

  private async executeRequest(
    input: ValidatedDeepSeekChatInput,
    apiKey: string,
    requestId: string,
  ): Promise<DeepSeekChatResult> {
    let response: RequestUrlResponse;
    try {
      response = await withLogicalTimeout(
        this.requestExecutor({
          url: DEEPSEEK_CHAT_COMPLETIONS_URL,
          method: "POST",
          contentType: "application/json",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(toApiRequest(input)),
          throw: false,
        }),
        this.timeoutMs,
        requestId,
      );
    } catch (error) {
      if (error instanceof DeepSeekError) throw error;
      throw new DeepSeekError("network_error", "The DeepSeek network request failed.", {
        requestId,
        retryable: true,
      });
    }

    if (response.status < 200 || response.status >= 300) {
      throw mapHttpError(response.status, requestId);
    }

    let responseBody: unknown;
    try {
      responseBody = response.json as unknown;
    } catch {
      throw new DeepSeekError("invalid_json", "DeepSeek returned an invalid response.", {
        requestId,
      });
    }

    const parsed = DeepSeekApiResponseSchema.safeParse(responseBody);
    if (!parsed.success) {
      throw new DeepSeekError("invalid_json", "DeepSeek returned an invalid response.", {
        requestId,
      });
    }

    const choice = parsed.data.choices[0];
    if (choice === undefined) {
      throw new DeepSeekError("empty_response", "DeepSeek returned no choices.", {
        requestId,
      });
    }

    if (choice.finish_reason === "insufficient_system_resource") {
      throw new DeepSeekError(
        "server_unavailable",
        "DeepSeek stopped because inference resources were unavailable.",
        { requestId, retryable: true },
      );
    }

    if (choice.finish_reason === "content_filter") {
      throw new DeepSeekError("content_filtered", "DeepSeek filtered the response content.", {
        requestId,
      });
    }

    const content = choice.message.content;
    if (content === null || content.trim() === "") {
      throw new DeepSeekError("empty_response", "DeepSeek returned empty content.", {
        requestId,
      });
    }

    const reasoningTokens =
      parsed.data.usage.completion_tokens_details?.reasoning_tokens;

    return {
      id: parsed.data.id,
      model: parsed.data.model,
      content,
      reasoningContent: choice.message.reasoning_content ?? undefined,
      finishReason: choice.finish_reason,
      usage: {
        promptTokens: parsed.data.usage.prompt_tokens,
        completionTokens: parsed.data.usage.completion_tokens,
        totalTokens: parsed.data.usage.total_tokens,
        promptCacheHitTokens: parsed.data.usage.prompt_cache_hit_tokens,
        promptCacheMissTokens: parsed.data.usage.prompt_cache_miss_tokens,
        reasoningTokens,
      },
    };
  }
}

function toApiRequest(input: ValidatedDeepSeekChatInput): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: input.model,
    messages: input.messages,
    thinking: { type: input.thinkingMode },
    response_format: { type: input.responseFormat },
    stream: false,
  };

  if (input.reasoningEffort !== undefined) {
    body.reasoning_effort = input.reasoningEffort;
  }
  if (input.maxTokens !== undefined) {
    body.max_tokens = input.maxTokens;
  }

  return body;
}

function withLogicalTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  requestId: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = globalThis.setTimeout(() => {
      reject(
        new DeepSeekError("timeout", "The DeepSeek request timed out.", {
          requestId,
          retryable: true,
        }),
      );
    }, timeoutMs);

    promise.then(
      (value) => {
        globalThis.clearTimeout(timeout);
        resolve(value);
      },
      (error: unknown) => {
        globalThis.clearTimeout(timeout);
        reject(
          error instanceof Error
            ? error
            : new Error("Request executor rejected without an Error."),
        );
      },
    );
  });
}
