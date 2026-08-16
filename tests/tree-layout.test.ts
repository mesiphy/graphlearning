import { describe, expect, it } from "vitest";

import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import { rebuildLearningTree } from "../src/domain/learning-tree";
import {
  CANVAS_TREE_COLUMN_GAP,
  CANVAS_TREE_NODE_HEIGHT,
  CANVAS_TREE_NODE_WIDTH,
  CANVAS_TREE_ROW_GAP,
  layoutLearningTree,
  type TreeLayoutPosition,
} from "../src/infrastructure/canvas/tree-layout";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";

describe("deterministic Canvas tree layout", () => {
  it("uses depth for x and stable preorder for y", () => {
    const nodes = createFiftyNodeTree().slice(0, 7);
    const tree = rebuildLearningTree(createSession(nodes[0]!.id), nodes);
    const layout = layoutLearningTree(tree);
    const horizontalStride =
      CANVAS_TREE_NODE_WIDTH + CANVAS_TREE_COLUMN_GAP;
    const verticalStride = CANVAS_TREE_NODE_HEIGHT + CANVAS_TREE_ROW_GAP;

    expect(
      tree.preorder.map((node) => layout.positions.get(node.id)),
    ).toEqual(
      tree.preorder.map((node, preorderIndex) => ({
        nodeId: node.id,
        depth: depthOf(node, tree.nodesById),
        preorderIndex,
        x: depthOf(node, tree.nodesById) * horizontalStride,
        y: preorderIndex * verticalStride,
        width: CANVAS_TREE_NODE_WIDTH,
        height: CANVAS_TREE_NODE_HEIGHT,
      })),
    );
  });

  it("lays out a 50-node tree repeatably without any overlap", () => {
    const nodes = createFiftyNodeTree();
    const tree = rebuildLearningTree(createSession(nodes[0]!.id), nodes);
    const first = layoutLearningTree(tree);
    const second = layoutLearningTree(tree);
    const positions = [...first.positions.values()];

    expect(positions).toHaveLength(50);
    expect([...first.positions.values()]).toEqual([
      ...second.positions.values(),
    ]);
    expect(first.maxDepth).toBe(5);
    expect(first.maxY).toBe(
      49 * (CANVAS_TREE_NODE_HEIGHT + CANVAS_TREE_ROW_GAP),
    );

    for (const [index, left] of positions.entries()) {
      for (const right of positions.slice(index + 1)) {
        expect(rectanglesOverlap(left, right)).toBe(false);
      }
    }
  });
});

function createSession(rootNodeId: string): LearningSessionV1 {
  return {
    schemaVersion: 1,
    id: SESSION_ID,
    title: "Fifty-node Canvas fixture",
    rootNodeId,
    status: "active",
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:00+08:00",
  };
}

function createFiftyNodeTree(): LearningNodeV1[] {
  return Array.from({ length: 50 }, (_, index) => {
    const parentIndex = index === 0 ? null : Math.floor((index - 1) / 2);
    return {
      schemaVersion: 1,
      id: nodeId(index),
      sessionId: SESSION_ID,
      parentId: parentIndex === null ? null : nodeId(parentIndex),
      question: `Canvas node ${index + 1}`,
      answerMarkdown: `Answer ${index + 1}`,
      userNotesMarkdown: "",
      questionType: parentIndex === null ? "root" : "deepening",
      learningStatus: "exploring",
      generationStatus: "ready",
      requestId: "33333333-3333-4333-8333-333333333333",
      attemptCount: 1,
      createdAt: "2026-07-23T09:00:00+08:00",
      updatedAt: "2026-07-23T09:00:05+08:00",
      model: "deepseek-v4-flash",
      thinkingEnabled: false,
    };
  });
}

function depthOf(
  node: LearningNodeV1,
  nodesById: ReadonlyMap<string, LearningNodeV1>,
): number {
  let depth = 0;
  let current = node;
  while (current.parentId !== null) {
    const parent = nodesById.get(current.parentId);
    if (parent === undefined) throw new Error("Missing test parent.");
    current = parent;
    depth += 1;
  }
  return depth;
}

function nodeId(index: number): string {
  const prefix = (index + 1).toString(16).padStart(8, "0");
  return `${prefix}-0000-4000-8000-000000000000`;
}

function rectanglesOverlap(
  left: TreeLayoutPosition,
  right: TreeLayoutPosition,
): boolean {
  return (
    left.x < right.x + right.width &&
    left.x + left.width > right.x &&
    left.y < right.y + right.height &&
    left.y + left.height > right.y
  );
}
