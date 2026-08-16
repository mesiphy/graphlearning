import { describe, expect, it } from "vitest";

import type {
  DeepSeekChatInput,
  DeepSeekChatResult,
  DeepSeekClient,
} from "../src/application/ports/deepseek-client";
import { BranchContextBuilder } from "../src/application/services/branch-context-builder";
import { loadLearningSessionTree } from "../src/application/services/load-learning-session-tree";
import { QuestionGenerationService } from "../src/application/services/question-generation-service";
import { SessionMutex } from "../src/application/services/session-mutex";
import { AskLearningQuestionUseCase } from "../src/application/use-cases/ask-learning-question";
import { CreateLearningSessionUseCase } from "../src/application/use-cases/create-learning-session";
import { RetryLearningNodeUseCase } from "../src/application/use-cases/retry-learning-node";
import { UpdateNodeClassificationUseCase } from "../src/application/use-cases/update-node-classification";
import { DeepSeekError } from "../src/infrastructure/deepseek/deepseek-errors";
import { NodeRepository } from "../src/repositories/node-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import type { DomainIdFactory } from "../src/services/node-id-generator";
import { FakeDeepSeekClient } from "./support/fake-deepseek-client";
import { FakeTextVault } from "./support/fake-text-vault";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const A_ID = "22222222-2222-4222-8222-222222222222";
const B_ID = "44444444-4444-4444-8444-444444444444";
const C_ID = "66666666-6666-4666-8666-666666666666";
const D_ID = "88888888-8888-4888-8888-888888888888";
const E_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const REQUEST_IDS = [
  "33333333-3333-4333-8333-333333333333",
  "55555555-5555-4555-8555-555555555555",
  "77777777-7777-4777-8777-777777777777",
  "99999999-9999-4999-8999-999999999999",
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
] as const;
const NOW = "2026-07-23T09:00:00+08:00";

describe("P2 learning conversation", () => {
  it("persists A/B/C/D, isolates the D payload, retries in place and restores state", async () => {
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const nodes = new NodeRepository(vault);
    const client = new FakeDeepSeekClient();
    client.enqueueSuccess("A 模型回答");
    client.enqueueSuccess("B 模型回答");
    client.enqueueSuccess("C 模型回答");
    client.enqueueSuccess("D 模型回答", {
      promptTokens: 3_120,
      completionTokens: 980,
      totalTokens: 4_100,
      promptCacheHitTokens: 2_410,
      promptCacheMissTokens: 710,
      reasoningTokens: 0,
    });
    client.enqueueFailure(
      new DeepSeekError("network_error", "Synthetic network failure.", {
        requestId: "test-network-request",
      }),
    );
    client.enqueueSuccess("E 重试回答");

    const builder = new BranchContextBuilder();
    const mutex = new SessionMutex();
    const generator = new QuestionGenerationService(
      nodes,
      client,
      sequenceFactory(REQUEST_IDS),
      () => NOW,
    );
    const createSession = new CreateLearningSessionUseCase(
      sessions,
      nodes,
      builder,
      generator,
      () => "deepseek-v4-flash",
      sequenceFactory([SESSION_ID, A_ID]),
      () => NOW,
    );
    const ask = new AskLearningQuestionUseCase(
      sessions,
      nodes,
      builder,
      generator,
      mutex,
      () => "deepseek-v4-flash",
      sequenceFactory([B_ID, C_ID, D_ID, E_ID]),
      () => NOW,
    );
    const retry = new RetryLearningNodeUseCase(
      sessions,
      nodes,
      builder,
      generator,
      mutex,
      () => "deepseek-v4-flash",
    );

    const created = await createSession.execute({
      title: "Transformer",
      rootQuestion: "A 根问题",
      sourceNotePath: "课程/Transformer.md",
    });
    expect(created.generation.outcome).toBe("ready");
    const folderPath = created.storedSession.location.folderPath;

    const b = await ask.execute({
      folderPath,
      parentNodeId: A_ID,
      question: "B 分支问题",
    });
    const c = await ask.execute({
      folderPath,
      parentNodeId: A_ID,
      question: "C 兄弟问题",
    });
    await vault.processTextFile(b.generation.record.filePath, (markdown) =>
      markdown.replace("B 模型回答", "B 用户编辑回答"),
    );
    const d = await ask.execute({
      folderPath,
      parentNodeId: B_ID,
      question: "D 当前问题",
      sourceExcerpt: "缩放可以稳定 softmax 输入。",
      sourceNotePath: "私密课程/Transformer.md",
      questionType: "clarification",
    });

    expect(c.generation.record.node.parentId).toBe(A_ID);
    expect(d.generation.scope.includedNodeIds).toEqual([A_ID, B_ID]);
    const dPayload = JSON.stringify(client.calls[3]?.messages);
    expect(dPayload).toContain("A 根问题");
    expect(dPayload).toContain("A 模型回答");
    expect(dPayload).toContain("B 分支问题");
    expect(dPayload).toContain("B 用户编辑回答");
    expect(dPayload).toContain("D 当前问题");
    expect(dPayload).toContain("<source_material>");
    expect(dPayload).not.toContain("C 兄弟问题");
    expect(dPayload).not.toContain("C 模型回答");
    expect(dPayload).not.toContain("私密课程/Transformer.md");
    expect(d.generation.record.node.usage).toEqual({
      promptTokens: 3_120,
      completionTokens: 980,
      cacheHitTokens: 2_410,
      cacheMissTokens: 710,
      reasoningTokens: 0,
    });

    const failed = await ask.execute({
      folderPath,
      parentNodeId: D_ID,
      question: "E 断网问题",
    });
    expect(failed.generation).toMatchObject({
      outcome: "failed",
      errorCode: "network_error",
      record: {
        filePath: failed.draft.filePath,
        node: {
          id: E_ID,
          question: "E 断网问题",
          generationStatus: "failed",
          attemptCount: 1,
        },
      },
    });
    const beforeRetry = await nodes.loadAll(
      created.storedSession.location,
      SESSION_ID,
    );
    const retried = await retry.execute({ folderPath, nodeId: E_ID });
    const afterRetry = await nodes.loadAll(
      created.storedSession.location,
      SESSION_ID,
    );
    expect(retried).toMatchObject({
      outcome: "ready",
      record: {
        filePath: failed.draft.filePath,
        node: {
          id: E_ID,
          answerMarkdown: "E 重试回答",
          generationStatus: "ready",
          attemptCount: 2,
        },
      },
    });
    expect(afterRetry).toHaveLength(beforeRetry.length);

    const callsBeforeClassification = client.calls.length;
    const classification = new UpdateNodeClassificationUseCase(
      sessions,
      nodes,
      () => NOW,
    );
    await classification.execute({
      folderPath,
      nodeId: D_ID,
      questionType: "application",
      learningStatus: "uncertain",
    });
    expect(client.calls).toHaveLength(callsBeforeClassification);

    const restartedVault = new FakeTextVault(vault.snapshot());
    const restored = await loadLearningSessionTree(
      new SessionRepository(restartedVault),
      new NodeRepository(restartedVault),
      folderPath,
    );
    expect(restored.tree.preorder.map((node) => node.id)).toEqual([
      A_ID,
      B_ID,
      D_ID,
      E_ID,
      C_ID,
    ]);
    expect(restored.tree.nodesById.get(D_ID)).toMatchObject({
      questionType: "application",
      learningStatus: "uncertain",
      answerMarkdown: "D 模型回答",
      usage: { promptTokens: 3_120, cacheHitTokens: 2_410 },
    });
    expect(restored.tree.nodesById.get(E_ID)).toMatchObject({
      generationStatus: "ready",
      attemptCount: 2,
      answerMarkdown: "E 重试回答",
    });
  });

  it("suppresses a duplicate click while the session request is in flight", async () => {
    const setup = await createReadyRoot();
    const deferred = new DeferredDeepSeekClient();
    const mutex = new SessionMutex();
    const generator = new QuestionGenerationService(
      setup.nodes,
      deferred,
      sequenceFactory([REQUEST_IDS[1]]),
      () => NOW,
    );
    const ask = new AskLearningQuestionUseCase(
      setup.sessions,
      setup.nodes,
      new BranchContextBuilder(),
      generator,
      mutex,
      () => "deepseek-v4-flash",
      sequenceFactory([B_ID]),
      () => NOW,
    );

    const first = ask.execute({
      folderPath: setup.folderPath,
      parentNodeId: A_ID,
      question: "B first click",
    });
    await deferred.started;
    await expect(
      ask.execute({
        folderPath: setup.folderPath,
        parentNodeId: A_ID,
        question: "Duplicate click",
      }),
    ).rejects.toMatchObject({ code: "session_busy" });
    deferred.resolve("B answer");
    await expect(first).resolves.toMatchObject({
      generation: { outcome: "ready" },
    });

    const loaded = await loadLearningSessionTree(
      setup.sessions,
      setup.nodes,
      setup.folderPath,
    );
    expect(loaded.nodeFiles).toHaveLength(2);
    expect(loaded.tree.preorder.map((node) => node.question)).toEqual([
      "A root",
      "B first click",
    ]);
    expect(mutex.isLocked(SESSION_ID)).toBe(false);
  });

  it("ignores a late response when requestId has already changed", async () => {
    const setup = await createReadyRoot();
    const deferred = new DeferredDeepSeekClient();
    const mutex = new SessionMutex();
    const generator = new QuestionGenerationService(
      setup.nodes,
      deferred,
      sequenceFactory([REQUEST_IDS[1]]),
      () => NOW,
    );
    const ask = new AskLearningQuestionUseCase(
      setup.sessions,
      setup.nodes,
      new BranchContextBuilder(),
      generator,
      mutex,
      () => "deepseek-v4-flash",
      sequenceFactory([B_ID]),
      () => NOW,
    );

    const pending = ask.execute({
      folderPath: setup.folderPath,
      parentNodeId: A_ID,
      question: "B stale response",
    });
    await deferred.started;
    const whileGenerating = await loadLearningSessionTree(
      setup.sessions,
      setup.nodes,
      setup.folderPath,
    );
    const generating = whileGenerating.nodeFiles.find(
      (record) => record.node.id === B_ID,
    );
    if (generating === undefined) throw new Error("Generating node was not persisted.");
    const replacementRequestId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    await setup.nodes.update(generating.filePath, SESSION_ID, (node) => ({
      ...node,
      requestId: replacementRequestId,
    }));
    deferred.resolve("Late answer must not win");

    await expect(pending).rejects.toMatchObject({
      code: "stale_response",
    });
    const after = await setup.nodes.loadAll(setup.location, SESSION_ID);
    expect(after.find((record) => record.node.id === B_ID)?.node).toMatchObject({
      generationStatus: "generating",
      requestId: replacementRequestId,
      answerMarkdown: "",
    });
    expect(mutex.isLocked(SESSION_ID)).toBe(false);
  });
});

async function createReadyRoot(): Promise<{
  readonly vault: FakeTextVault;
  readonly sessions: SessionRepository;
  readonly nodes: NodeRepository;
  readonly folderPath: string;
  readonly location: Awaited<
    ReturnType<CreateLearningSessionUseCase["execute"]>
  >["storedSession"]["location"];
}> {
  const vault = new FakeTextVault();
  const sessions = new SessionRepository(vault);
  const nodes = new NodeRepository(vault);
  const client = new FakeDeepSeekClient();
  client.enqueueSuccess("A answer");
  const generator = new QuestionGenerationService(
    nodes,
    client,
    sequenceFactory([REQUEST_IDS[0]]),
    () => NOW,
  );
  const created = await new CreateLearningSessionUseCase(
    sessions,
    nodes,
    new BranchContextBuilder(),
    generator,
    () => "deepseek-v4-flash",
    sequenceFactory([SESSION_ID, A_ID]),
    () => NOW,
  ).execute({ title: "Concurrency", rootQuestion: "A root" });
  return {
    vault,
    sessions,
    nodes,
    folderPath: created.storedSession.location.folderPath,
    location: created.storedSession.location,
  };
}

class DeferredDeepSeekClient implements DeepSeekClient {
  readonly calls: DeepSeekChatInput[] = [];
  readonly started: Promise<void>;
  private readonly result: Promise<DeepSeekChatResult>;
  private notifyStarted!: () => void;
  private resolveResult!: (result: DeepSeekChatResult) => void;

  constructor() {
    this.started = new Promise((resolve) => {
      this.notifyStarted = resolve;
    });
    this.result = new Promise((resolve) => {
      this.resolveResult = resolve;
    });
  }

  chat(input: DeepSeekChatInput): Promise<DeepSeekChatResult> {
    this.calls.push(input);
    this.notifyStarted();
    return this.result;
  }

  resolve(content: string): void {
    this.resolveResult({
      id: "deferred-result",
      model: "deepseek-v4-flash",
      content,
      finishReason: "stop",
      usage: {
        promptTokens: 100,
        completionTokens: 20,
        totalTokens: 120,
      },
    });
  }
}

function sequenceFactory(values: readonly string[]): DomainIdFactory {
  let index = 0;
  return () => {
    const value = values[index];
    index += 1;
    if (value === undefined) throw new Error("The deterministic ID sequence is empty.");
    return value;
  };
}
