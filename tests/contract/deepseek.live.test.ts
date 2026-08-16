import type { RequestUrlResponse } from "obsidian";
import { describe, expect, it } from "vitest";

import {
  RequestUrlDeepSeekClient,
  type RequestExecutor,
} from "../../src/infrastructure/deepseek/deepseek-client";

const apiKey = process.env.DEEPSEEK_API_KEY;

const fetchExecutor: RequestExecutor = async (parameters) => {
  const fetchResponse = await fetch(parameters.url, {
    method: parameters.method,
    headers: parameters.headers,
    body: typeof parameters.body === "string" ? parameters.body : undefined,
  });
  const text = await fetchResponse.text();
  let json: unknown;
  try {
    json = JSON.parse(text) as unknown;
  } catch {
    json = undefined;
  }

  return {
    status: fetchResponse.status,
    headers: Object.fromEntries(fetchResponse.headers.entries()),
    arrayBuffer: await new Blob([text]).arrayBuffer(),
    json,
    text,
  } satisfies RequestUrlResponse;
};

describe.skipIf(apiKey === undefined)("DeepSeek live contract", () => {
  it("returns final content from V4 Flash with thinking explicitly disabled", async () => {
    const client = new RequestUrlDeepSeekClient({
      requestExecutor: fetchExecutor,
      secretProvider: { getApiKey: () => apiKey ?? null },
      timeoutMs: 60_000,
    });

    const result = await client.chat({
      model: "deepseek-v4-flash",
      messages: [
        {
          role: "user",
          content: "Connectivity check. Reply with exactly: OK",
        },
      ],
      thinkingMode: "disabled",
      maxTokens: 16,
      responseFormat: "text",
    });

    expect(result.content.trim().length).toBeGreaterThan(0);
    expect(result.model).toBe("deepseek-v4-flash");
    expect(result.usage.totalTokens).toBeGreaterThan(0);
  });
});
