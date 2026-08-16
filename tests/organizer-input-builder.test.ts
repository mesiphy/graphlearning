import { describe, expect, it } from "vitest";

import {
  OrganizerInputBuilder,
  OrganizerInputError,
} from "../src/application/services/organizer-input-builder";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const A_ID = "22222222-2222-4222-8222-222222222222";
const B_ID = "44444444-4444-4444-8444-444444444444";

describe("OrganizerInputBuilder", () => {
  it("serializes only supplied session nodes in stable order without paths", () => {
    const a = createNode(A_ID, null, "A 根问题", "A 用户编辑后的回答", "uncertain");
    const b = createNode(B_ID, A_ID, "B 分支", "B 回答", "todo");

    const result = new OrganizerInputBuilder().build(session, [a, b]);

    expect(result.data.nodes.map((node) => node.node_id)).toEqual([A_ID, B_ID]);
    expect(result.data.nodes[0]).toMatchObject({
      position: 1,
      answer: "A 用户编辑后的回答",
      learning_status: "uncertain",
      question_type: "root",
    });
    expect(result.data.nodes[1]).toMatchObject({
      position: 2,
      parent_id: A_ID,
      learning_status: "todo",
    });
    expect(result.json).not.toContain("source_note");
    expect(result.json).not.toContain("AI Learning/");
    expect(result.truncatedNodeIds).toEqual([]);
  });

  it("truncates oversized answers deterministically within the exact budget", () => {
    const nodes = Array.from({ length: 8 }, (_, index) =>
      createNode(
        nodeId(index),
        index === 0 ? null : nodeId(index - 1),
        `Question ${index}`,
        `${index}-${"x".repeat(5_000)}`,
        index % 2 === 0 ? "exploring" : "uncertain",
      ),
    );
    const builder = new OrganizerInputBuilder(4_000);

    const first = builder.build(
      { ...session, rootNodeId: nodes[0]!.id },
      nodes,
    );
    const second = builder.build(
      { ...session, rootNodeId: nodes[0]!.id },
      nodes,
    );

    expect(first.estimatedChars).toBeLessThanOrEqual(4_000);
    expect(first.data.nodes).toHaveLength(8);
    expect(first.truncatedNodeIds).toHaveLength(8);
    expect(second).toEqual(first);
  });

  it("rejects cross-session input", () => {
    const foreign = {
      ...createNode(A_ID, null, "A", "Answer", "exploring"),
      sessionId: "99999999-9999-4999-8999-999999999999",
    };

    try {
      new OrganizerInputBuilder().build(session, [foreign]);
    } catch (error) {
      expect(error).toBeInstanceOf(OrganizerInputError);
      if (error instanceof OrganizerInputError) {
        expect(error.code).toBe("session_mismatch");
        return;
      }
    }
    throw new Error("Expected cross-session organizer input to be rejected.");
  });
});

const session: LearningSessionV1 = {
  schemaVersion: 1,
  id: SESSION_ID,
  title: "Organizer input",
  rootNodeId: A_ID,
  status: "active",
  createdAt: "2026-07-23T09:00:00+08:00",
  updatedAt: "2026-07-23T09:00:00+08:00",
};

function createNode(
  id: string,
  parentId: string | null,
  question: string,
  answerMarkdown: string,
  learningStatus: LearningNodeV1["learningStatus"],
): LearningNodeV1 {
  return {
    schemaVersion: 1,
    id,
    sessionId: SESSION_ID,
    parentId,
    question,
    answerMarkdown,
    userNotesMarkdown: "",
    questionType: parentId === null ? "root" : "deepening",
    learningStatus,
    generationStatus: "ready",
    requestId: "33333333-3333-4333-8333-333333333333",
    attemptCount: 1,
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:05+08:00",
    model: "deepseek-v4-flash",
    thinkingEnabled: false,
  };
}

function nodeId(index: number): string {
  const prefix = (index + 10).toString(16).padStart(8, "0");
  return `${prefix}-0000-4000-8000-000000000000`;
}
