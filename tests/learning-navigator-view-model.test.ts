import { describe, expect, it } from "vitest";

import { resolveLearningFilePath } from "../src/application/services/learning-file-context";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import { rebuildLearningTree } from "../src/domain/learning-tree";
import type { StoredLearningNode } from "../src/repositories/node-repository";
import {
  buildLearningNavigatorViewModel,
  type LearningNavigatorNodeViewModel,
} from "../src/ui/learning-navigator-view-model";

describe("Learning Navigator view model", () => {
  it("builds an expandable 50-node tree and the full current path", () => {
    const nodes = Array.from({ length: 50 }, (_, index) =>
      createNode(index, index === 0 ? null : nodeId(index - 1)),
    );
    const session = createSession(nodes[0]!.id);
    const tree = rebuildLearningTree(session, nodes);
    const records: StoredLearningNode[] = nodes.map((node, index) => ({
      filePath: `AI Learning/Sessions/test/nodes/${String(index + 1).padStart(2, "0")}-node.md`,
      node,
      writable: true,
      warnings: [],
    }));

    const model = buildLearningNavigatorViewModel(
      tree,
      records,
      nodes[49]!.id,
    );

    expect(model.nodeCount).toBe(50);
    expect(model.currentPath).toHaveLength(50);
    expect(model.currentPath[0]?.id).toBe(nodes[0]!.id);
    expect(model.currentPath[49]?.id).toBe(nodes[49]!.id);
    expect(flatten(model.root)).toHaveLength(50);
    expect(flatten(model.root).filter((node) => node.current)).toHaveLength(1);
    expect(model.root.statusIcon).toBe("◐");
    expect(model.root.usageLabel).toContain("缓存命中 60");
  });

  it("resolves only session.md and direct node Markdown files", () => {
    expect(
      resolveLearningFilePath(
        "AI Learning/Sessions/2026-07-23-topic/session.md",
      ),
    ).toEqual({
      kind: "session",
      folderPath: "AI Learning/Sessions/2026-07-23-topic",
      filePath: "AI Learning/Sessions/2026-07-23-topic/session.md",
    });
    expect(
      resolveLearningFilePath(
        "AI Learning/Sessions/2026-07-23-topic/nodes/01-root.md",
      ),
    ).toMatchObject({
      kind: "node",
      folderPath: "AI Learning/Sessions/2026-07-23-topic",
    });
    expect(
      resolveLearningFilePath(
        "AI Learning/Sessions/2026-07-23-topic/nodes/nested/bad.md",
      ),
    ).toBeNull();
    expect(resolveLearningFilePath("Notes/topic.md")).toBeNull();
  });
});

function createSession(rootNodeId: string): LearningSessionV1 {
  return {
    schemaVersion: 1,
    id: "11111111-1111-4111-8111-111111111111",
    title: "Fifty nodes",
    rootNodeId,
    status: "active",
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:00+08:00",
  };
}

function createNode(index: number, parentId: string | null): LearningNodeV1 {
  return {
    schemaVersion: 1,
    id: nodeId(index),
    sessionId: "11111111-1111-4111-8111-111111111111",
    parentId,
    question: `Node ${index + 1}`,
    answerMarkdown: `Answer ${index + 1}`,
    userNotesMarkdown: "",
    questionType: parentId === null ? "root" : "deepening",
    learningStatus: "exploring",
    generationStatus: "ready",
    requestId: "33333333-3333-4333-8333-333333333333",
    attemptCount: 1,
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:05+08:00",
    model: "deepseek-v4-flash",
    thinkingEnabled: false,
    usage: {
      promptTokens: 100,
      completionTokens: 20,
      cacheHitTokens: 60,
    },
  };
}

function nodeId(index: number): string {
  const prefix = (index + 1).toString(16).padStart(8, "0");
  return `${prefix}-0000-4000-8000-000000000000`;
}

function flatten(
  root: LearningNavigatorNodeViewModel,
): LearningNavigatorNodeViewModel[] {
  const result: LearningNavigatorNodeViewModel[] = [];
  const pending = [root];
  while (pending.length > 0) {
    const node = pending.pop();
    if (node === undefined) continue;
    result.push(node);
    for (const child of node.children) pending.push(child);
  }
  return result;
}
