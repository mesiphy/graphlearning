import { describe, expect, it } from "vitest";

import {
  LearningTreeValidationError,
  rebuildLearningTree,
  type LearningTreeIssueCode,
} from "../src/domain/learning-tree";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import corruptTree from "./fixtures/domain/learning-tree.corrupt.json";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const ROOT_ID = "22222222-2222-4222-8222-222222222222";

const session: LearningSessionV1 = {
  schemaVersion: 1,
  id: SESSION_ID,
  title: "Tree validation",
  rootNodeId: ROOT_ID,
  status: "active",
  createdAt: "2026-07-23T09:00:00+08:00",
  updatedAt: "2026-07-23T09:00:00+08:00",
};

describe("rebuildLearningTree", () => {
  it("rebuilds a complete deterministic tree", () => {
    const root = createRoot();
    const firstChild = createChild(
      "44444444-4444-4444-8444-444444444444",
      ROOT_ID,
      "First child",
    );
    const grandchild = createChild(
      "55555555-5555-4555-8555-555555555555",
      firstChild.id,
      "Grandchild",
    );

    const tree = rebuildLearningTree(session, [root, firstChild, grandchild]);

    expect(tree.root).toEqual(root);
    expect([...tree.nodesById.keys()]).toEqual([
      ROOT_ID,
      firstChild.id,
      grandchild.id,
    ]);
    expect(tree.childrenByParentId.get(ROOT_ID)).toEqual([firstChild]);
    expect(tree.preorder.map((node) => node.id)).toEqual([
      ROOT_ID,
      firstChild.id,
      grandchild.id,
    ]);
  });

  it("reports the corrupt duplicate-ID fixture", () => {
    const duplicateId = corruptTree.duplicateNodeId;
    const first = createChild(duplicateId, ROOT_ID, "Duplicate A");
    const second = createChild(duplicateId, ROOT_ID, "Duplicate B");

    expectIssueCodes([createRoot(), first, second], ["duplicate_node_id"]);
  });

  it("reports a missing parent without returning a partial tree", () => {
    const orphan = createChild(
      "44444444-4444-4444-8444-444444444444",
      corruptTree.missingParentId,
      "Orphan",
    );

    expectIssueCodes([createRoot(), orphan], ["missing_parent"]);
  });

  it("defensively reports a self-reference", () => {
    const node = createChild(corruptTree.selfNodeId, ROOT_ID, "Self parent");
    const selfReferencing = { ...node, parentId: node.id } as LearningNodeV1;

    expectIssueCodes([createRoot(), selfReferencing], ["self_parent"]);
  });

  it("reports a parent cycle from the corrupt fixture", () => {
    const [firstFixture, secondFixture] = corruptTree.cycle;
    if (firstFixture === undefined || secondFixture === undefined) {
      throw new Error("Cycle fixture is incomplete.");
    }
    const first = createChild(
      firstFixture.id,
      firstFixture.parentId,
      "Cycle A",
    );
    const second = createChild(
      secondFixture.id,
      secondFixture.parentId,
      "Cycle B",
    );

    expectIssueCodes([createRoot(), first, second], ["cycle"]);
  });

  it("reports a missing declared root and a node from another session", () => {
    const foreign = {
      ...createChild(
        "44444444-4444-4444-8444-444444444444",
        ROOT_ID,
        "Foreign",
      ),
      sessionId: "88888888-8888-4888-8888-888888888888",
    };

    expectIssueCodes([foreign], [
      "session_mismatch",
      "missing_parent",
      "missing_root",
    ]);
  });
});

function createRoot(): LearningNodeV1 {
  return {
    ...createNodeBase(ROOT_ID, "Root question"),
    parentId: null,
    questionType: "root",
  };
}

function createChild(
  id: string,
  parentId: string,
  question: string,
): LearningNodeV1 {
  return {
    ...createNodeBase(id, question),
    parentId,
    questionType: "deepening",
  };
}

function createNodeBase(id: string, question: string): LearningNodeV1 {
  return {
    schemaVersion: 1,
    id,
    sessionId: SESSION_ID,
    parentId: null,
    question,
    answerMarkdown: `Answer to ${question}`,
    userNotesMarkdown: "",
    questionType: "root",
    learningStatus: "exploring",
    generationStatus: "ready",
    requestId: "33333333-3333-4333-8333-333333333333",
    attemptCount: 1,
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:05+08:00",
    model: "deepseek-chat",
    thinkingEnabled: false,
  };
}

function expectIssueCodes(
  nodes: readonly LearningNodeV1[],
  expectedCodes: readonly LearningTreeIssueCode[],
): void {
  try {
    rebuildLearningTree(session, nodes);
  } catch (error) {
    expect(error).toBeInstanceOf(LearningTreeValidationError);
    if (error instanceof LearningTreeValidationError) {
      expect(error.issues.map((issue) => issue.code)).toEqual(expectedCodes);
      expect(error.message).toMatch(/^Learning tree is invalid:/u);
      return;
    }
  }
  throw new Error("Expected tree reconstruction to fail.");
}
