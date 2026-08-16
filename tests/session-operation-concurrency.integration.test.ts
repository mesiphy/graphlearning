import { describe, expect, it } from "vitest";

import type {
  DeepSeekChatInput,
  DeepSeekChatResult,
  DeepSeekClient,
} from "../src/application/ports/deepseek-client";
import { BranchContextBuilder } from "../src/application/services/branch-context-builder";
import { LearningOrganizerService } from "../src/application/services/learning-organizer-service";
import { OrganizerInputBuilder } from "../src/application/services/organizer-input-builder";
import { QuestionGenerationService } from "../src/application/services/question-generation-service";
import { SessionMutex } from "../src/application/services/session-mutex";
import { AskLearningQuestionUseCase } from "../src/application/use-cases/ask-learning-question";
import { GenerateLearningCanvasUseCase } from "../src/application/use-cases/generate-learning-canvas";
import { OrganizeLearningSessionUseCase } from "../src/application/use-cases/organize-learning-session";
import { CanvasWriter } from "../src/infrastructure/canvas/canvas-writer";
import { CanvasOutputRepository } from "../src/repositories/canvas-output-repository";
import { NodeRepository } from "../src/repositories/node-repository";
import { OrganizerOutputRepository } from "../src/repositories/organizer-output-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import type { DomainIdFactory } from "../src/services/node-id-generator";
import { FakeDeepSeekClient } from "./support/fake-deepseek-client";
import { FakeTextVault } from "./support/fake-text-vault";
import {
  createP5SessionFixture,
  fixtureUuid,
  P5_FIXTURE_SESSION_ID,
} from "./support/p5-reliability-fixtures";

const CHILD_ID = "60000000-0000-4000-8000-000000000001";
const REQUEST_ID = "60000000-0000-4000-8000-000000000002";
const NOW = "2026-07-24T11:00:00+08:00";

describe("session operation concurrency", () => {
  it("blocks organize and Canvas writes while a question request is active", async () => {
    const fixture = createP5SessionFixture(1);
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const nodes = new NodeRepository(vault);
    const stored = await sessions.create(fixture.session);
    await nodes.create(
      stored.location,
      P5_FIXTURE_SESSION_ID,
      fixture.nodes[0]!,
      1,
    );
    const deferred = new DeferredDeepSeekClient();
    const mutex = new SessionMutex();
    const generator = new QuestionGenerationService(
      nodes,
      deferred,
      sequenceFactory([REQUEST_ID]),
      () => NOW,
    );
    const ask = new AskLearningQuestionUseCase(
      sessions,
      nodes,
      new BranchContextBuilder(),
      generator,
      mutex,
      () => "deepseek-v4-flash",
      sequenceFactory([CHILD_ID]),
      () => NOW,
    );
    const organizerClient = new FakeDeepSeekClient();
    const organize = new OrganizeLearningSessionUseCase(
      sessions,
      nodes,
      new OrganizerOutputRepository(vault),
      new OrganizerInputBuilder(),
      new LearningOrganizerService(organizerClient),
      mutex,
      () => "deepseek-v4-flash",
      () => NOW,
    );
    const canvas = new GenerateLearningCanvasUseCase(
      sessions,
      nodes,
      new CanvasOutputRepository(vault),
      new CanvasWriter(),
      mutex,
      () => NOW,
    );

    const pendingQuestion = ask.execute({
      folderPath: stored.location.folderPath,
      parentNodeId: fixtureUuid(1),
      question: "并发中的问题必须只创建一次",
    });
    await deferred.started;

    await expect(
      organize.execute({ folderPath: stored.location.folderPath }),
    ).rejects.toMatchObject({ code: "session_busy" });
    await expect(
      canvas.execute({ folderPath: stored.location.folderPath }),
    ).rejects.toMatchObject({ code: "session_busy" });
    expect(organizerClient.calls).toHaveLength(0);
    expect(vault.listFiles(stored.location.outputsFolderPath)).toEqual([]);

    deferred.resolve("并发请求完成");
    await expect(pendingQuestion).resolves.toMatchObject({
      generation: {
        outcome: "ready",
        record: { node: { id: CHILD_ID, answerMarkdown: "并发请求完成" } },
      },
    });
    await expect(
      nodes.loadAll(stored.location, P5_FIXTURE_SESSION_ID),
    ).resolves.toHaveLength(2);
    expect(mutex.isLocked(P5_FIXTURE_SESSION_ID)).toBe(false);
  });
});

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
      id: "deferred-p5-result",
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
    if (value === undefined) throw new Error("No deterministic ID remains.");
    return value;
  };
}
