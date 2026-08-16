import { describe, expect, it } from "vitest";

import type { DeepSeekChatResult } from "../src/application/ports/deepseek-client";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import {
  completeNodeGeneration,
  failNodeGeneration,
  NodeGenerationTransitionError,
  startNodeGeneration,
} from "../src/domain/node-generation-state";

const REQUEST_ONE = "33333333-3333-4333-8333-333333333333";
const REQUEST_TWO = "44444444-4444-4444-8444-444444444444";

describe("node generation state", () => {
  it("transitions draft → generating → ready and stores usage", () => {
    const generating = startNodeGeneration(
      createDraft(),
      REQUEST_ONE,
      "2026-07-23T09:00:01+08:00",
      "deepseek-v4-flash",
    );
    const ready = completeNodeGeneration(
      generating,
      REQUEST_ONE,
      createResult(),
      "2026-07-23T09:00:02+08:00",
    );

    expect(generating).toMatchObject({
      generationStatus: "generating",
      requestId: REQUEST_ONE,
      attemptCount: 1,
    });
    expect(ready).toMatchObject({
      generationStatus: "ready",
      answerMarkdown: "Generated answer",
      requestId: REQUEST_ONE,
      attemptCount: 1,
      model: "deepseek-v4-flash",
      thinkingEnabled: false,
      usage: {
        promptTokens: 100,
        completionTokens: 20,
        cacheHitTokens: 60,
        cacheMissTokens: 40,
        reasoningTokens: 0,
      },
    });
  });

  it("transitions to failed and retries the same node", () => {
    const generating = startNodeGeneration(
      createDraft(),
      REQUEST_ONE,
      "2026-07-23T09:00:01+08:00",
      "deepseek-v4-flash",
    );
    const failed = failNodeGeneration(
      generating,
      REQUEST_ONE,
      "network_error",
      "2026-07-23T09:00:02+08:00",
    );
    const retrying = startNodeGeneration(
      failed,
      REQUEST_TWO,
      "2026-07-23T09:00:03+08:00",
      "deepseek-v4-flash",
    );

    expect(failed).toMatchObject({
      id: generating.id,
      generationStatus: "failed",
      lastError: "network_error",
      attemptCount: 1,
    });
    expect(retrying).toMatchObject({
      id: generating.id,
      generationStatus: "generating",
      requestId: REQUEST_TWO,
      attemptCount: 2,
    });
    expect(retrying.lastError).toBeUndefined();
  });

  it("rejects a stale response", () => {
    const generating = startNodeGeneration(
      createDraft(),
      REQUEST_ONE,
      "2026-07-23T09:00:01+08:00",
      "deepseek-v4-flash",
    );

    expect(() =>
      completeNodeGeneration(
        generating,
        REQUEST_TWO,
        createResult(),
        "2026-07-23T09:00:02+08:00",
      ),
    ).toThrow(NodeGenerationTransitionError);
  });
});

function createDraft(): LearningNodeV1 {
  return {
    schemaVersion: 1,
    id: "22222222-2222-4222-8222-222222222222",
    sessionId: "11111111-1111-4111-8111-111111111111",
    parentId: null,
    question: "Question",
    answerMarkdown: "",
    userNotesMarkdown: "",
    questionType: "root",
    learningStatus: "exploring",
    generationStatus: "draft",
    attemptCount: 0,
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:00+08:00",
    model: "deepseek-v4-flash",
    thinkingEnabled: false,
  };
}

function createResult(): DeepSeekChatResult {
  return {
    id: "chat-result",
    model: "deepseek-v4-flash",
    content: "Generated answer",
    finishReason: "stop",
    usage: {
      promptTokens: 100,
      completionTokens: 20,
      totalTokens: 120,
      promptCacheHitTokens: 60,
      promptCacheMissTokens: 40,
      reasoningTokens: 0,
    },
  };
}
