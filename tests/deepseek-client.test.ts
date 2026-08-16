import type { RequestUrlParam, RequestUrlResponse } from "obsidian";
import { describe, expect, it, vi } from "vitest";

import type { DeepSeekChatInput } from "../src/application/ports/deepseek-client";
import {
  RequestUrlDeepSeekClient,
  type RequestExecutor,
} from "../src/infrastructure/deepseek/deepseek-client";
import { DeepSeekError } from "../src/infrastructure/deepseek/deepseek-errors";
import type {
  DeepSeekLogEvent,
  DeepSeekLogger,
} from "../src/infrastructure/deepseek/deepseek-logger";
import type { RetryPolicy } from "../src/infrastructure/deepseek/deepseek-retry";
import fixture from "./fixtures/deepseek/chat-completion.non-thinking.json";

const REQUEST_ID = "22222222-2222-4222-8222-222222222222";
const SYNTHETIC_API_KEY = ["synthetic", "secret", "value"].join("-");

const validInput: DeepSeekChatInput = {
  model: "deepseek-v4-flash",
  messages: [{ role: "user", content: "Synthetic connectivity check" }],
  thinkingMode: "disabled",
  maxTokens: 16,
  responseFormat: "text",
};

function response(status: number, json: unknown): RequestUrlResponse {
  return {
    status,
    headers: {},
    arrayBuffer: new ArrayBuffer(0),
    json,
    text: JSON.stringify(json),
  };
}

function successResponse(): RequestUrlResponse {
  return response(200, structuredClone(fixture.response));
}

function immediateRetryPolicy(maxAttempts = 3, delaysMs = [1_000, 2_000]): RetryPolicy {
  return {
    maxAttempts,
    delaysMs,
    sleep: async () => undefined,
  };
}

function createClient(
  requestExecutor: RequestExecutor,
  options: {
    retryPolicy?: RetryPolicy;
    logger?: DeepSeekLogger;
    timeoutMs?: number;
  } = {},
): RequestUrlDeepSeekClient {
  return new RequestUrlDeepSeekClient({
    requestExecutor,
    secretProvider: { getApiKey: () => SYNTHETIC_API_KEY },
    timeoutMs: options.timeoutMs ?? 45_000,
    retryPolicy: options.retryPolicy ?? immediateRetryPolicy(),
    logger: options.logger,
    createRequestId: () => REQUEST_ID,
    now: () => 1_000,
  });
}

async function expectErrorCode(
  promise: Promise<unknown>,
  code: DeepSeekError["code"],
): Promise<DeepSeekError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(DeepSeekError);
    expect((error as DeepSeekError).code).toBe(code);
    return error as DeepSeekError;
  }

  throw new Error("Expected promise to reject");
}

describe("RequestUrlDeepSeekClient", () => {
  it("sends the current non-thinking contract and parses the offline fixture", async () => {
    let captured: RequestUrlParam | undefined;
    const executor: RequestExecutor = async (parameters) => {
      captured = parameters;
      return successResponse();
    };
    const client = createClient(executor);

    const result = await client.chat(validInput);

    expect(result).toMatchObject({
      id: "fixture-chat-completion-id",
      model: "deepseek-v4-flash",
      content: "OK",
      finishReason: "stop",
      usage: {
        promptTokens: 9,
        completionTokens: 1,
        totalTokens: 10,
        reasoningTokens: 0,
      },
    });
    expect(captured).toBeDefined();
    expect(captured?.throw).toBe(false);
    expect(captured?.headers?.Authorization).toBe(`Bearer ${SYNTHETIC_API_KEY}`);
    if (typeof captured?.body !== "string") {
      throw new Error("Expected a JSON string request body");
    }
    const body = JSON.parse(captured.body) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: "deepseek-v4-flash",
      thinking: { type: "disabled" },
      response_format: { type: "text" },
      stream: false,
      max_tokens: 16,
    });
    expect(body).not.toHaveProperty("api_key");
  });

  it("maps organizer thinking and JSON Output options to the API request", async () => {
    let captured: RequestUrlParam | undefined;
    const client = createClient(async (parameters) => {
      captured = parameters;
      return successResponse();
    });

    await client.chat({
      model: "deepseek-v4-pro",
      messages: [
        { role: "system", content: "Return JSON." },
        { role: "user", content: '{"nodes":[]}' },
      ],
      thinkingMode: "enabled",
      reasoningEffort: "high",
      maxTokens: 32_768,
      responseFormat: "json_object",
    });

    if (typeof captured?.body !== "string") {
      throw new Error("Expected a JSON string request body");
    }
    const body = JSON.parse(captured.body) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: "deepseek-v4-pro",
      thinking: { type: "enabled" },
      reasoning_effort: "high",
      response_format: { type: "json_object" },
      max_tokens: 32_768,
      stream: false,
    });
  });

  it.each([
    [400, "invalid_request"],
    [401, "invalid_api_key"],
    [402, "insufficient_balance"],
    [422, "invalid_parameters"],
    [429, "rate_limited"],
    [500, "server_unavailable"],
    [503, "server_unavailable"],
  ] as const)("maps HTTP %i to %s", async (status, code) => {
    const executor = vi.fn(async () => response(status, { error: "redacted" }));
    const client = createClient(executor, {
      retryPolicy: immediateRetryPolicy(1),
    });

    const error = await expectErrorCode(client.chat(validInput), code);

    expect(error.status).toBe(status);
    expect(executor).toHaveBeenCalledTimes(1);
  });

  it("retries 429 responses with the frozen one- and two-unit backoff", async () => {
    const sleeps: number[] = [];
    const executor = vi
      .fn<RequestExecutor>()
      .mockResolvedValueOnce(response(429, {}))
      .mockResolvedValueOnce(response(429, {}))
      .mockResolvedValueOnce(successResponse());
    const client = createClient(executor, {
      retryPolicy: {
        maxAttempts: 3,
        delaysMs: [1_000, 2_000],
        sleep: async (milliseconds) => {
          sleeps.push(milliseconds);
        },
      },
    });

    await expect(client.chat(validInput)).resolves.toMatchObject({ content: "OK" });
    expect(executor).toHaveBeenCalledTimes(3);
    expect(sleeps).toEqual([1_000, 2_000]);
  });

  it("does not retry authentication failures", async () => {
    const executor = vi.fn(async () => response(401, {}));
    const client = createClient(executor);

    await expectErrorCode(client.chat(validInput), "invalid_api_key");
    expect(executor).toHaveBeenCalledTimes(1);
  });

  it("retries network failures and never exposes the underlying exception text", async () => {
    const events: DeepSeekLogEvent[] = [];
    const logger: DeepSeekLogger = { record: (event) => events.push(event) };
    const executor = vi.fn(async () => {
      throw new Error(`network failed with ${SYNTHETIC_API_KEY}`);
    });
    const client = createClient(executor, { logger });

    const error = await expectErrorCode(client.chat(validInput), "network_error");

    expect(executor).toHaveBeenCalledTimes(3);
    expect(error.message).not.toContain(SYNTHETIC_API_KEY);
    expect(JSON.stringify(events)).not.toContain(SYNTHETIC_API_KEY);
    expect(JSON.stringify(events)).not.toContain("Synthetic connectivity check");
  });

  it("maps a structurally invalid response separately from empty content", async () => {
    const invalidClient = createClient(async () => response(200, { object: "unexpected" }), {
      retryPolicy: immediateRetryPolicy(1),
    });
    const emptyFixture = structuredClone(fixture.response);
    emptyFixture.choices[0]!.message.content = "   ";
    const emptyClient = createClient(async () => response(200, emptyFixture), {
      retryPolicy: immediateRetryPolicy(1),
    });

    await expectErrorCode(invalidClient.chat(validInput), "invalid_json");
    await expectErrorCode(emptyClient.chat(validInput), "empty_response");
  });

  it("retries the resource-exhausted finish reason", async () => {
    const exhaustedFixture = structuredClone(fixture.response);
    exhaustedFixture.choices[0]!.finish_reason = "insufficient_system_resource";
    exhaustedFixture.choices[0]!.message.content = "";
    const executor = vi
      .fn<RequestExecutor>()
      .mockResolvedValueOnce(response(200, exhaustedFixture))
      .mockResolvedValueOnce(successResponse());
    const client = createClient(executor);

    await expect(client.chat(validInput)).resolves.toMatchObject({ content: "OK" });
    expect(executor).toHaveBeenCalledTimes(2);
  });

  it("rejects invalid local parameters before making a request", async () => {
    const executor = vi.fn(async () => successResponse());
    const client = createClient(executor);

    await expectErrorCode(
      client.chat({ ...validInput, messages: [{ role: "user", content: "" }] }),
      "invalid_parameters",
    );
    expect(executor).not.toHaveBeenCalled();
  });

  it("sanitizes failures while reading SecretStorage", async () => {
    const client = new RequestUrlDeepSeekClient({
      requestExecutor: async () => successResponse(),
      secretProvider: {
        getApiKey: () => {
          throw new Error(`secret read failed: ${SYNTHETIC_API_KEY}`);
        },
      },
      timeoutMs: 45_000,
      retryPolicy: immediateRetryPolicy(1),
      createRequestId: () => REQUEST_ID,
    });

    const error = await expectErrorCode(client.chat(validInput), "unknown");
    expect(error.message).not.toContain(SYNTHETIC_API_KEY);
  });

  it("implements a logical timeout without relying on request cancellation", async () => {
    vi.useFakeTimers();
    try {
      const executor = vi.fn(
        () => new Promise<RequestUrlResponse>(() => undefined),
      );
      const client = createClient(executor, {
        timeoutMs: 5_000,
        retryPolicy: immediateRetryPolicy(1),
      });
      const pending = client.chat(validInput);
      const expectedError = expectErrorCode(pending, "timeout");

      await vi.advanceTimersByTimeAsync(5_000);
      await expectedError;
      expect(executor).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
