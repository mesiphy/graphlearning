import type { LearningNodeV1 } from "../../src/domain/learning-node";
import type { LearningSessionV1 } from "../../src/domain/learning-session";

export const P5_FIXTURE_NODE_COUNTS = [1, 10, 50] as const;
export const P5_FIXTURE_SESSION_ID =
  "10000000-0000-4000-8000-000000000001";
export const P5_FIXTURE_CREATED_AT = "2026-07-24T08:00:00+08:00";

export interface P5SessionFixture {
  readonly session: LearningSessionV1;
  readonly nodes: readonly LearningNodeV1[];
}

export function createP5SessionFixture(
  nodeCount: (typeof P5_FIXTURE_NODE_COUNTS)[number],
  title = `P5 ${nodeCount} 节点 reliability fixture`,
): P5SessionFixture {
  const ids = Array.from({ length: nodeCount }, (_, index) =>
    fixtureUuid(index + 1),
  );
  const nodes = ids.map((id, index): LearningNodeV1 => {
    const parentIndex = index === 0 ? null : Math.floor((index - 1) / 2);
    const parentId = parentIndex === null ? null : ids[parentIndex]!;
    return {
      schemaVersion: 1,
      id,
      sessionId: P5_FIXTURE_SESSION_ID,
      parentId,
      question: index === 0 ? "根问题 Root question" : `问题 Question ${index + 1}`,
      answerMarkdown: `回答 Answer ${index + 1}`,
      userNotesMarkdown:
        index === nodeCount - 1 ? "用户补充 must survive restart" : "",
      questionType: parentId === null ? "root" : "deepening",
      learningStatus: index % 5 === 0 ? "uncertain" : "exploring",
      generationStatus: "ready",
      requestId: requestUuid(index + 1),
      attemptCount: 1,
      createdAt: P5_FIXTURE_CREATED_AT,
      updatedAt: P5_FIXTURE_CREATED_AT,
      model: "deepseek-v4-flash",
      thinkingEnabled: false,
      usage: {
        promptTokens: index + 10,
        completionTokens: index + 2,
      },
    };
  });

  return {
    session: {
      schemaVersion: 1,
      id: P5_FIXTURE_SESSION_ID,
      title,
      rootNodeId: ids[0]!,
      status: "active",
      createdAt: P5_FIXTURE_CREATED_AT,
      updatedAt: P5_FIXTURE_CREATED_AT,
    },
    nodes,
  };
}

export function fixtureUuid(index: number): string {
  return `20000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

export function requestUuid(index: number): string {
  return `30000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}
