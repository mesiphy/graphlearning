import { describe, expect, it } from "vitest";

import { BranchContextBuilder } from "../src/application/services/branch-context-builder";
import { InterruptedGenerationRecoveryService } from "../src/application/services/interrupted-generation-recovery";
import { QuestionGenerationService } from "../src/application/services/question-generation-service";
import { SessionMutex } from "../src/application/services/session-mutex";
import { RetryLearningNodeUseCase } from "../src/application/use-cases/retry-learning-node";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import { NodeRepository } from "../src/repositories/node-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import type { DomainIdFactory } from "../src/services/node-id-generator";
import { FakeDeepSeekClient } from "./support/fake-deepseek-client";
import { FakeTextVault } from "./support/fake-text-vault";
import {
  createP5SessionFixture,
  P5_FIXTURE_SESSION_ID,
} from "./support/p5-reliability-fixtures";

const INTERRUPTED_REQUEST_ID =
  "40000000-0000-4000-8000-000000000001";
const RETRY_REQUEST_ID = "40000000-0000-4000-8000-000000000002";
const RECOVERED_AT = "2026-07-24T09:00:00+08:00";

describe("interrupted generation recovery", () => {
  it("turns a previous-process generating node into a retryable failure", async () => {
    const fixture = createP5SessionFixture(1);
    const originalVault = new FakeTextVault();
    const originalSessions = new SessionRepository(originalVault);
    const originalNodes = new NodeRepository(originalVault);
    const stored = await originalSessions.create(fixture.session);
    const root = await originalNodes.create(
      stored.location,
      fixture.session.id,
      fixture.nodes[0]!,
      1,
    );
    await originalNodes.update(root.filePath, fixture.session.id, (node) =>
      toGenerating(node),
    );
    await originalNodes.update(root.filePath, fixture.session.id, (node) => ({
      ...node,
      answerMarkdown: "用户在中断前写下的部分回答",
      userNotesMarkdown: "本地补充不得丢失",
    }));
    await originalVault.processTextFile(root.filePath, (markdown) =>
      `${markdown.replace(
        "\n---\n\n#",
        '\ncustom_p5_marker: "preserve-me"\n---\n\n#',
      )}\nP5 manual tail must survive.\n`,
    );

    const restartedVault = new FakeTextVault(originalVault.snapshot());
    const sessions = new SessionRepository(restartedVault);
    const nodes = new NodeRepository(restartedVault);
    const mutex = new SessionMutex();
    const recovery = new InterruptedGenerationRecoveryService(
      sessions,
      nodes,
      mutex,
      () => RECOVERED_AT,
    );

    await expect(recovery.recover(stored.location.folderPath)).resolves.toEqual({
      recoveredCount: 1,
      skippedReadOnlyCount: 0,
    });
    await expect(recovery.recover(stored.location.folderPath)).resolves.toEqual({
      recoveredCount: 0,
      skippedReadOnlyCount: 0,
    });

    const recovered = (
      await nodes.loadAll(stored.location, P5_FIXTURE_SESSION_ID)
    )[0]!;
    expect(recovered.filePath).toBe(root.filePath);
    expect(recovered.node).toMatchObject({
      generationStatus: "failed",
      requestId: INTERRUPTED_REQUEST_ID,
      lastError: "unknown",
      attemptCount: 2,
      answerMarkdown: "用户在中断前写下的部分回答",
      userNotesMarkdown: "本地补充不得丢失",
      updatedAt: RECOVERED_AT,
    });
    const recoveredMarkdown = await restartedVault.readTextFile(root.filePath);
    expect(recoveredMarkdown).toContain('custom_p5_marker: "preserve-me"');
    expect(recoveredMarkdown).toContain("P5 manual tail must survive.");

    const client = new FakeDeepSeekClient();
    client.enqueueSuccess("恢复后重试成功");
    const generator = new QuestionGenerationService(
      nodes,
      client,
      sequenceFactory([RETRY_REQUEST_ID]),
      () => RECOVERED_AT,
    );
    const retry = new RetryLearningNodeUseCase(
      sessions,
      nodes,
      new BranchContextBuilder(),
      generator,
      mutex,
      () => "deepseek-v4-flash",
    );
    const result = await retry.execute({
      folderPath: stored.location.folderPath,
      nodeId: fixture.session.rootNodeId,
    });

    expect(result).toMatchObject({
      outcome: "ready",
      record: {
        filePath: root.filePath,
        node: {
          generationStatus: "ready",
          answerMarkdown: "恢复后重试成功",
          attemptCount: 3,
          userNotesMarkdown: "本地补充不得丢失",
        },
      },
    });
    await expect(
      nodes.loadAll(stored.location, P5_FIXTURE_SESSION_ID),
    ).resolves.toHaveLength(1);
  });

  it("does not recover a request owned by the current plugin process", async () => {
    const fixture = createP5SessionFixture(1);
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const nodes = new NodeRepository(vault);
    const stored = await sessions.create(fixture.session);
    const root = await nodes.create(
      stored.location,
      fixture.session.id,
      fixture.nodes[0]!,
      1,
    );
    await nodes.update(root.filePath, fixture.session.id, (node) =>
      toGenerating(node),
    );
    const mutex = new SessionMutex();
    let release!: () => void;
    const operation = mutex.runExclusive(
      fixture.session.id,
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const recovery = new InterruptedGenerationRecoveryService(
      sessions,
      nodes,
      mutex,
      () => RECOVERED_AT,
    );

    await expect(recovery.recover(stored.location.folderPath)).resolves.toEqual({
      recoveredCount: 0,
      skippedReadOnlyCount: 0,
    });
    expect((await nodes.loadAll(stored.location, fixture.session.id))[0]?.node)
      .toMatchObject({
        generationStatus: "generating",
        requestId: INTERRUPTED_REQUEST_ID,
      });
    release();
    await operation;
  });

  it("reports an interrupted legacy node without rewriting the read-only file", async () => {
    const fixture = createP5SessionFixture(1);
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const nodes = new NodeRepository(vault);
    const stored = await sessions.create(fixture.session);
    const root = await nodes.create(
      stored.location,
      fixture.session.id,
      fixture.nodes[0]!,
      1,
    );
    await nodes.update(root.filePath, fixture.session.id, (node) =>
      toGenerating(node),
    );
    await vault.processTextFile(root.filePath, (markdown) => {
      const closingFrontmatter = markdown.indexOf("\n---\n", 4);
      if (closingFrontmatter < 0) throw new Error("Fixture frontmatter is missing.");
      return `${markdown.slice(0, closingFrontmatter + 5)}
# Legacy interrupted node

## 问题

只读旧格式问题

## 回答

中断前部分回答

## 来源摘录

## 我的补充

旧格式用户补充
`;
    });
    const before = await vault.readTextFile(root.filePath);
    const recovery = new InterruptedGenerationRecoveryService(
      sessions,
      nodes,
      new SessionMutex(),
      () => RECOVERED_AT,
    );

    await expect(recovery.recover(stored.location.folderPath)).resolves.toEqual({
      recoveredCount: 0,
      skippedReadOnlyCount: 1,
    });
    await expect(vault.readTextFile(root.filePath)).resolves.toBe(before);
  });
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

function toGenerating(node: LearningNodeV1): LearningNodeV1 {
  return {
    ...node,
    answerMarkdown: "",
    generationStatus: "generating",
    requestId: INTERRUPTED_REQUEST_ID,
    lastError: undefined,
    attemptCount: node.attemptCount + 1,
    usage: undefined,
  };
}
