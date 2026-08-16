import { describe, expect, it } from "vitest";

import { LearningNodeV1Schema } from "../src/domain/learning-node";
import { LearningSessionV1Schema } from "../src/domain/learning-session";
import invalidNode from "./fixtures/domain/learning-node.invalid.json";
import validNode from "./fixtures/domain/learning-node.valid.json";
import invalidSession from "./fixtures/domain/learning-session.invalid.json";
import validSession from "./fixtures/domain/learning-session.valid.json";

describe("LearningSessionV1Schema", () => {
  it("accepts the valid v1 fixture", () => {
    expect(LearningSessionV1Schema.safeParse(validSession).success).toBe(true);
  });

  it("rejects the invalid v1 fixture", () => {
    expect(LearningSessionV1Schema.safeParse(invalidSession).success).toBe(false);
  });

  it("rejects updatedAt earlier than createdAt", () => {
    expect(
      LearningSessionV1Schema.safeParse({
        ...validSession,
        updatedAt: "2026-07-23T08:59:59+08:00",
      }).success,
    ).toBe(false);
  });
});

describe("LearningNodeV1Schema", () => {
  it("accepts the valid v1 fixture", () => {
    expect(LearningNodeV1Schema.safeParse(validNode).success).toBe(true);
  });

  it("rejects the invalid v1 fixture", () => {
    expect(LearningNodeV1Schema.safeParse(invalidNode).success).toBe(false);
  });

  it("requires null parent only for root questions", () => {
    expect(
      LearningNodeV1Schema.safeParse({
        ...validNode,
        questionType: "clarification",
      }).success,
    ).toBe(false);
    expect(
      LearningNodeV1Schema.safeParse({
        ...validNode,
        parentId: "44444444-4444-4444-8444-444444444444",
      }).success,
    ).toBe(false);
  });

  it("rejects a self parent", () => {
    expect(
      LearningNodeV1Schema.safeParse({
        ...validNode,
        questionType: "deepening",
        parentId: validNode.id,
      }).success,
    ).toBe(false);
  });

  it("requires request metadata for generating and failed states", () => {
    expect(
      LearningNodeV1Schema.safeParse({
        ...validNode,
        generationStatus: "generating",
        answerMarkdown: "",
        requestId: undefined,
        attemptCount: 0,
      }).success,
    ).toBe(false);
    expect(
      LearningNodeV1Schema.safeParse({
        ...validNode,
        generationStatus: "failed",
        answerMarkdown: "",
        lastError: undefined,
      }).success,
    ).toBe(false);
  });

  it("allows an empty answer while a valid draft is persisted", () => {
    const draft = {
      ...validNode,
      generationStatus: "draft",
      answerMarkdown: "",
      requestId: undefined,
      attemptCount: 0,
      usage: undefined,
    };

    expect(LearningNodeV1Schema.safeParse(draft).success).toBe(true);
  });

  it("requires a non-blank answer for ready nodes", () => {
    expect(
      LearningNodeV1Schema.safeParse({
        ...validNode,
        answerMarkdown: "  \n",
      }).success,
    ).toBe(false);
  });
});
