import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { LearningOrganizerService } from "../src/application/services/learning-organizer-service";
import { DeepSeekError } from "../src/infrastructure/deepseek/deepseek-errors";
import { FakeDeepSeekClient } from "./support/fake-deepseek-client";

const A_ID = "22222222-2222-4222-8222-222222222222";
const B_ID = "44444444-4444-4444-8444-444444444444";
const C_ID = "66666666-6666-4666-8666-666666666666";
const ALLOWED_IDS = new Set([A_ID, B_ID, C_ID]);
const VALID_OUTPUT = readFileSync(
  new URL("./fixtures/organizer/learning-map.valid.json", import.meta.url),
  "utf8",
);

describe("LearningOrganizerService", () => {
  it("uses thinking JSON Output with the configured organizer model", async () => {
    const client = new FakeDeepSeekClient();
    client.enqueueSuccess(VALID_OUTPUT);

    const result = await new LearningOrganizerService(client).organize(
      '{"session":{},"nodes":[]}',
      ALLOWED_IDS,
      "deepseek-v4-pro",
    );

    expect(result).toMatchObject({ outcome: "ready", attemptCount: 1 });
    expect(client.calls).toHaveLength(1);
    expect(client.calls[0]).toMatchObject({
      model: "deepseek-v4-pro",
      thinkingMode: "enabled",
      reasoningEffort: "high",
      maxTokens: 32_768,
      responseFormat: "json_object",
    });
    expect(client.calls[0]?.messages[0]?.content.toLocaleLowerCase("en-US")).toContain(
      "json",
    );
  });

  it("repairs invalid JSON once without resending the raw invalid output", async () => {
    const client = new FakeDeepSeekClient();
    client.enqueueSuccess("not-json-private-marker");
    client.enqueueSuccess(VALID_OUTPUT);

    const result = await new LearningOrganizerService(client).organize(
      '{"session":{"title":"test"},"nodes":[]}',
      ALLOWED_IDS,
      "deepseek-v4-flash",
    );

    expect(result).toMatchObject({ outcome: "ready", attemptCount: 2 });
    expect(client.calls).toHaveLength(2);
    expect(client.calls[1]?.messages[1]?.content).toContain("invalid_json");
    expect(JSON.stringify(client.calls[1]?.messages)).not.toContain(
      "not-json-private-marker",
    );
  });

  it("repairs an empty response and a length-truncated response once", async () => {
    const emptyClient = new FakeDeepSeekClient();
    emptyClient.enqueueFailure(
      new DeepSeekError("empty_response", "Synthetic empty response.", {
        requestId: "empty-organizer",
      }),
    );
    emptyClient.enqueueSuccess(VALID_OUTPUT);

    await expect(
      new LearningOrganizerService(emptyClient).organize(
        '{"session":{},"nodes":[]}',
        ALLOWED_IDS,
        "deepseek-v4-flash",
      ),
    ).resolves.toMatchObject({ outcome: "ready", attemptCount: 2 });

    const lengthClient = new FakeDeepSeekClient();
    lengthClient.enqueue((input) => ({
      id: "length-result",
      model: input.model,
      content: VALID_OUTPUT,
      finishReason: "length",
      usage: {
        promptTokens: 100,
        completionTokens: 20,
        totalTokens: 120,
      },
    }));
    lengthClient.enqueueSuccess(VALID_OUTPUT);

    await expect(
      new LearningOrganizerService(lengthClient).organize(
        '{"session":{},"nodes":[]}',
        ALLOWED_IDS,
        "deepseek-v4-flash",
      ),
    ).resolves.toMatchObject({ outcome: "ready", attemptCount: 2 });
    expect(lengthClient.calls[1]?.messages[1]?.content).toContain(
      "truncated_response",
    );
  });

  it("returns both raw attempts after two invalid outputs", async () => {
    const client = new FakeDeepSeekClient();
    client.enqueueSuccess("first invalid raw");
    client.enqueueSuccess("second invalid raw");

    const result = await new LearningOrganizerService(client).organize(
      '{"session":{},"nodes":[]}',
      ALLOWED_IDS,
      "deepseek-v4-flash",
    );

    expect(result).toEqual({
      outcome: "invalid",
      attempts: [
        {
          outcome: "invalid",
          attempt: 1,
          issueCodes: ["invalid_json"],
          rawContent: "first invalid raw",
        },
        {
          outcome: "invalid",
          attempt: 2,
          issueCodes: ["invalid_json"],
          rawContent: "second invalid raw",
        },
      ],
    });
  });
});
