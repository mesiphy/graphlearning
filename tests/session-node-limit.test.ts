import { describe, expect, it } from "vitest";

import { BranchContextBuilder } from "../src/application/services/branch-context-builder";
import { QuestionGenerationService } from "../src/application/services/question-generation-service";
import { SessionMutex } from "../src/application/services/session-mutex";
import { AskLearningQuestionUseCase } from "../src/application/use-cases/ask-learning-question";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import { NodeRepository } from "../src/repositories/node-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import { FakeDeepSeekClient } from "./support/fake-deepseek-client";
import { FakeTextVault } from "./support/fake-text-vault";

describe("session node limit", () => {
  it("rejects node 51 before creating a draft or calling DeepSeek", async () => {
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const nodes = new NodeRepository(vault);
    const session = createSession();
    const { location } = await sessions.create(session);
    const existingNodes = Array.from({ length: 50 }, (_, index) =>
      createNode(index),
    );
    await Promise.all(
      existingNodes.map((node, index) =>
        nodes.create(location, session.id, node, index + 1),
      ),
    );
    const client = new FakeDeepSeekClient();
    const mutex = new SessionMutex();
    const ask = new AskLearningQuestionUseCase(
      sessions,
      nodes,
      new BranchContextBuilder(),
      new QuestionGenerationService(nodes, client),
      mutex,
      () => "deepseek-v4-flash",
    );

    await expect(
      ask.execute({
        folderPath: location.folderPath,
        parentNodeId: existingNodes[49]!.id,
        question: "Node 51",
      }),
    ).rejects.toMatchObject({ code: "session_node_limit_reached" });

    await expect(nodes.loadAll(location, session.id)).resolves.toHaveLength(50);
    expect(client.calls).toEqual([]);
    expect(mutex.isLocked(session.id)).toBe(false);
  });
});

function createSession(): LearningSessionV1 {
  return {
    schemaVersion: 1,
    id: "11111111-1111-4111-8111-111111111111",
    title: "Node limit",
    rootNodeId: nodeId(0),
    status: "active",
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:00+08:00",
  };
}

function createNode(index: number): LearningNodeV1 {
  return {
    schemaVersion: 1,
    id: nodeId(index),
    sessionId: "11111111-1111-4111-8111-111111111111",
    parentId: index === 0 ? null : nodeId(index - 1),
    question: `Node ${index + 1}`,
    answerMarkdown: `Answer ${index + 1}`,
    userNotesMarkdown: "",
    questionType: index === 0 ? "root" : "deepening",
    learningStatus: "exploring",
    generationStatus: "ready",
    requestId: "33333333-3333-4333-8333-333333333333",
    attemptCount: 1,
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:00+08:00",
    model: "deepseek-v4-flash",
    thinkingEnabled: false,
  };
}

function nodeId(index: number): string {
  const prefix = (index + 1).toString(16).padStart(8, "0");
  return `${prefix}-0000-4000-8000-000000000000`;
}
