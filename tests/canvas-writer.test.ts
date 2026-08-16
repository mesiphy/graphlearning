import { describe, expect, it } from "vitest";

import type { LearningNodeV1, QuestionType } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import { rebuildLearningTree } from "../src/domain/learning-tree";
import { CanvasWriter } from "../src/infrastructure/canvas/canvas-writer";
import { JsonCanvasSchema } from "../src/infrastructure/canvas/json-canvas";
import type { StoredLearningNode } from "../src/repositories/node-repository";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const SUMMARY_PATH =
  "AI Learning/Sessions/2026-07-23-canvas/outputs/learning-summary-20260723-100000.md";

describe("CanvasWriter", () => {
  it("creates deterministic file nodes, directed parent edges, labels and a summary", () => {
    const input = createWriterInput(true);
    const writer = new CanvasWriter();

    const first = writer.build(input);
    const second = writer.build(input);

    expect(first).toEqual(second);
    expect(JsonCanvasSchema.safeParse(first).success).toBe(true);
    expect(first.nodes).toHaveLength(7);
    expect(first.edges).toHaveLength(6);
    expect(first.nodes?.every((node) => node.type === "file")).toBe(true);
    expect(first.nodes?.slice(0, 6).map((node) => node.type === "file" && node.file))
      .toEqual(input.nodeFiles.map((record) => record.filePath));

    const parentEdges = first.edges?.slice(0, 5) ?? [];
    expect(parentEdges.map((edge) => edge.label)).toEqual([
      "前置",
      "澄清",
      "深入",
      "应用",
      "挑战",
    ]);
    expect(
      parentEdges.every(
        (edge) =>
          edge.fromNode === `learnbranch-node-${input.tree.root.id}` &&
          edge.fromSide === "right" &&
          edge.fromEnd === "none" &&
          edge.toSide === "left" &&
          edge.toEnd === "arrow",
      ),
    ).toBe(true);

    expect(first.nodes?.[6]).toMatchObject({
      id: `learnbranch-summary-${SESSION_ID}`,
      type: "file",
      file: SUMMARY_PATH,
      color: "4",
    });
    expect(first.edges?.[5]).toMatchObject({
      id: `learnbranch-edge-summary-${SESSION_ID}`,
      fromNode: `learnbranch-node-${input.tree.root.id}`,
      fromSide: "bottom",
      toNode: `learnbranch-summary-${SESSION_ID}`,
      toSide: "top",
      toEnd: "arrow",
      label: "学习总结",
    });
  });

  it("omits the summary node when the session has no latest summary", () => {
    const canvas = new CanvasWriter().build(createWriterInput(false));

    expect(canvas.nodes).toHaveLength(6);
    expect(canvas.edges).toHaveLength(5);
    expect(canvas.nodes?.some((node) => node.id.includes("summary"))).toBe(false);
  });

  it("rejects incomplete or duplicated node-file mappings", () => {
    const input = createWriterInput(true);
    const missing = {
      ...input,
      nodeFiles: input.nodeFiles.slice(1),
    };
    const duplicated = {
      ...input,
      nodeFiles: [...input.nodeFiles, input.nodeFiles[0]!],
    };

    expect(() => new CanvasWriter().build(missing)).toThrow(
      "Canvas node-file records are incomplete.",
    );
    expect(() => new CanvasWriter().build(duplicated)).toThrow(
      "Canvas node-file records do not match the learning tree.",
    );
  });
});

function createWriterInput(includeSummary: boolean): {
  readonly tree: ReturnType<typeof rebuildLearningTree>;
  readonly nodeFiles: readonly StoredLearningNode[];
} {
  const types: QuestionType[] = [
    "root",
    "prerequisite",
    "clarification",
    "deepening",
    "application",
    "challenge",
  ];
  const nodes = types.map((questionType, index) =>
    createNode(
      index,
      questionType === "root" ? null : nodeId(0),
      questionType,
    ),
  );
  const session: LearningSessionV1 = {
    schemaVersion: 1,
    id: SESSION_ID,
    title: "Canvas writer",
    rootNodeId: nodes[0]!.id,
    status: "organized",
    latestSummaryPath: includeSummary ? SUMMARY_PATH : undefined,
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T10:00:00+08:00",
  };
  const tree = rebuildLearningTree(session, nodes);
  const nodeFiles: StoredLearningNode[] = nodes.map((node, index) => ({
    filePath: `AI Learning/Sessions/2026-07-23-canvas/nodes/${String(index + 1).padStart(2, "0")}-node.md`,
    node,
    writable: true,
    warnings: [],
  }));
  return { tree, nodeFiles };
}

function createNode(
  index: number,
  parentId: string | null,
  questionType: QuestionType,
): LearningNodeV1 {
  return {
    schemaVersion: 1,
    id: nodeId(index),
    sessionId: SESSION_ID,
    parentId,
    question: `Question ${index + 1}`,
    answerMarkdown: `Answer ${index + 1}`,
    userNotesMarkdown: "",
    questionType,
    learningStatus: index % 2 === 0 ? "exploring" : "understood",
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
  const prefix = (index + 1).toString(16).padStart(8, "0");
  return `${prefix}-0000-4000-8000-000000000000`;
}
