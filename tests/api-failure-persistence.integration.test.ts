import { describe, expect, it } from "vitest";

import { BranchContextBuilder } from "../src/application/services/branch-context-builder";
import { loadLearningSessionTree } from "../src/application/services/load-learning-session-tree";
import { QuestionGenerationService } from "../src/application/services/question-generation-service";
import { CreateLearningSessionUseCase } from "../src/application/use-cases/create-learning-session";
import { NODE_GENERATION_ERROR_CODES } from "../src/domain/learning-node";
import { DeepSeekError } from "../src/infrastructure/deepseek/deepseek-errors";
import { NodeRepository } from "../src/repositories/node-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import type { DomainIdFactory } from "../src/services/node-id-generator";
import { FakeDeepSeekClient } from "./support/fake-deepseek-client";
import { FakeTextVault } from "./support/fake-text-vault";

const SESSION_ID = "50000000-0000-4000-8000-000000000001";
const ROOT_ID = "50000000-0000-4000-8000-000000000002";
const GENERATION_REQUEST_ID =
  "50000000-0000-4000-8000-000000000003";
const NOW = "2026-07-24T10:00:00+08:00";

const FAILURE_CODES = NODE_GENERATION_ERROR_CODES;

describe("API failure persistence", () => {
  it.each(FAILURE_CODES)(
    "keeps the question and session restartable after %s",
    async (code) => {
      const vault = new FakeTextVault();
      const sessions = new SessionRepository(vault);
      const nodes = new NodeRepository(vault);
      const client = new FakeDeepSeekClient();
      client.enqueueFailure(
        new DeepSeekError(code, "Synthetic safe API failure.", {
          requestId: "synthetic-request",
        }),
      );
      const generator = new QuestionGenerationService(
        nodes,
        client,
        sequenceFactory([GENERATION_REQUEST_ID]),
        () => NOW,
      );
      const create = new CreateLearningSessionUseCase(
        sessions,
        nodes,
        new BranchContextBuilder(),
        generator,
        () => "deepseek-v4-flash",
        sequenceFactory([SESSION_ID, ROOT_ID]),
        () => NOW,
      );

      const result = await create.execute({
        title: "API failure persistence",
        rootQuestion: `必须保留的问题 ${code}`,
      });

      expect(result.generation).toMatchObject({
        outcome: "failed",
        errorCode: code,
        record: {
          node: {
            id: ROOT_ID,
            question: `必须保留的问题 ${code}`,
            answerMarkdown: "",
            generationStatus: "failed",
            requestId: GENERATION_REQUEST_ID,
            lastError: code,
            attemptCount: 1,
          },
        },
      });
      const restartedVault = new FakeTextVault(vault.snapshot());
      const restored = await loadLearningSessionTree(
        new SessionRepository(restartedVault),
        new NodeRepository(restartedVault),
        result.storedSession.location.folderPath,
      );
      expect(restored.tree.session.id).toBe(SESSION_ID);
      expect(restored.tree.root).toMatchObject({
        id: ROOT_ID,
        question: `必须保留的问题 ${code}`,
        generationStatus: "failed",
        lastError: code,
      });
      expect(restored.nodeFiles).toHaveLength(1);
    },
  );
});

function sequenceFactory(values: readonly string[]): DomainIdFactory {
  let index = 0;
  return () => {
    const value = values[index];
    index += 1;
    if (value === undefined) throw new Error("No deterministic ID remains.");
    return value;
  };
}
