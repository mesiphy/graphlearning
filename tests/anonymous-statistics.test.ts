import { describe, expect, it } from "vitest";

import {
  AnonymousStatisticsCollector,
  AnonymousStatisticsSchema,
  serializeAnonymousStatistics,
} from "../src/application/services/anonymous-statistics";
import { ExportAnonymousStatisticsUseCase } from "../src/application/use-cases/export-anonymous-statistics";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import { AnonymousStatisticsOutputRepository } from "../src/repositories/anonymous-statistics-output-repository";
import { NodeRepository } from "../src/repositories/node-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import { FakeTextVault } from "./support/fake-text-vault";

const GENERATED_AT = "2026-07-24T12:34:56+08:00";

describe("anonymous statistics export", () => {
  it("returns zero-only statistics for a clean Vault and rejects extra identifiers", async () => {
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const statistics = await new AnonymousStatisticsCollector(
      vault,
      sessions,
      new NodeRepository(vault),
    ).collect();

    expect(statistics).toEqual({
      schemaVersion: 1,
      sessionCount: 0,
      averageNodeCount: 0,
      organizeCount: 0,
      canvasCount: 0,
      sessionsWithAtLeastThreeBranches: 0,
      failedNodeCount: 0,
      skippedCorruptSessionCount: 0,
    });
    expect(vault.getEntryKind("AI Learning/Sessions")).toBeNull();
    expect(
      AnonymousStatisticsSchema.safeParse({
        ...statistics,
        installationId: "not-allowed",
      }).success,
    ).toBe(false);
  });

  it("collects only aggregate numbers and skips corrupt sessions", async () => {
    const setup = await createStatisticsVault();
    const collector = new AnonymousStatisticsCollector(
      setup.vault,
      setup.sessions,
      setup.nodes,
    );

    const statistics = await collector.collect();
    const content = serializeAnonymousStatistics(statistics);
    const parsed = JSON.parse(content) as Record<string, unknown>;

    expect(statistics).toEqual({
      schemaVersion: 1,
      sessionCount: 3,
      averageNodeCount: 5,
      organizeCount: 2,
      canvasCount: 1,
      sessionsWithAtLeastThreeBranches: 2,
      failedNodeCount: 1,
      skippedCorruptSessionCount: 1,
    });
    expect(AnonymousStatisticsSchema.parse(parsed)).toEqual(statistics);
    expect(Object.values(parsed).every((value) => typeof value === "number")).toBe(
      true,
    );
    expect(content).not.toContain("Private");
    expect(content).not.toContain("私密");
    expect(content).not.toContain("session.md");
    expect(content).not.toContain("nodes/");
    expect(content).not.toMatch(/[0-9a-f]{8}-[0-9a-f-]{27}/iu);
  });

  it("writes a versioned local JSON file only when explicitly executed", async () => {
    const setup = await createStatisticsVault();
    const collector = new AnonymousStatisticsCollector(
      setup.vault,
      setup.sessions,
      setup.nodes,
    );
    const output = new AnonymousStatisticsOutputRepository(setup.vault);
    const useCase = new ExportAnonymousStatisticsUseCase(
      collector,
      output,
      () => GENERATED_AT,
    );
    expect(
      setup.vault.getEntryKind("AI Learning/Exports"),
    ).toBeNull();

    const first = await useCase.execute();
    const second = await useCase.execute();

    expect(first.filePath).toBe(
      "AI Learning/Exports/learnbranch-anonymous-statistics-20260724-123456.json",
    );
    expect(second.filePath).toBe(
      "AI Learning/Exports/learnbranch-anonymous-statistics-20260724-123456-2.json",
    );
    expect(first.content).toBe(second.content);
    expect(first.content).toBe(
      serializeAnonymousStatistics(first.statistics),
    );
    expect(first.content).not.toContain("installationId");
    expect(first.content).not.toContain("apiSecretName");
    expect(first.content).not.toContain("question");
    expect(first.content).not.toContain("answer");
  });
});

async function createStatisticsVault(): Promise<{
  readonly vault: FakeTextVault;
  readonly sessions: SessionRepository;
  readonly nodes: NodeRepository;
}> {
  const vault = new FakeTextVault();
  const sessions = new SessionRepository(vault);
  const nodes = new NodeRepository(vault);
  const locations = [];

  for (const [index, nodeCount] of [1, 4, 10].entries()) {
    const seed = index + 1;
    const sessionId = uuid(7, seed, 0);
    const nodeIds = Array.from({ length: nodeCount }, (_, nodeIndex) =>
      uuid(8, seed, nodeIndex + 1),
    );
    const createdAt = `2026-07-${String(20 + seed).padStart(2, "0")}T08:00:00+08:00`;
    const session: LearningSessionV1 = {
      schemaVersion: 1,
      id: sessionId,
      title: `Private 私密 session ${seed}`,
      rootNodeId: nodeIds[0]!,
      status: seed === 2 ? "organized" : "active",
      createdAt,
      updatedAt: createdAt,
    };
    const stored = await sessions.create(session);
    locations.push(stored.location);
    for (let nodeIndex = 0; nodeIndex < nodeCount; nodeIndex += 1) {
      const failed = seed === 3 && nodeIndex === nodeCount - 1;
      const node: LearningNodeV1 = {
        schemaVersion: 1,
        id: nodeIds[nodeIndex]!,
        sessionId,
        parentId: nodeIndex === 0 ? null : nodeIds[nodeIndex - 1]!,
        question: `Private question 私密问题 ${nodeIndex + 1}`,
        answerMarkdown: failed ? "" : `Private answer ${nodeIndex + 1}`,
        userNotesMarkdown: "",
        questionType: nodeIndex === 0 ? "root" : "deepening",
        learningStatus: "exploring",
        generationStatus: failed ? "failed" : "ready",
        requestId: uuid(9, seed, nodeIndex + 1),
        lastError: failed ? "network_error" : undefined,
        attemptCount: 1,
        createdAt,
        updatedAt: createdAt,
        model: "deepseek-v4-flash",
        thinkingEnabled: false,
      };
      await nodes.create(stored.location, sessionId, node, nodeIndex + 1);
    }
  }

  await vault.createTextFile(
    `${locations[1]!.outputsFolderPath}/learning-summary-20260724-010101.md`,
    "Private summary",
  );
  await vault.createTextFile(
    `${locations[1]!.outputsFolderPath}/learning-summary-20260724-010102.md`,
    "Private summary 2",
  );
  await vault.createTextFile(
    `${locations[2]!.outputsFolderPath}/learning-map-20260724-010103.canvas`,
    '{"nodes":[],"edges":[]}\n',
  );

  const corruptFolder =
    "AI Learning/Sessions/2099-12-31-private-corrupt-session";
  await vault.createFolder(corruptFolder);
  await vault.createFolder(`${corruptFolder}/nodes`);
  await vault.createFolder(`${corruptFolder}/outputs`);
  await vault.createTextFile(
    `${corruptFolder}/session.md`,
    "---\ntype: \"learning-session\"\nschema_version: 1\n---\n",
  );

  return { vault, sessions, nodes };
}

function uuid(namespace: number, seed: number, index: number): string {
  return `${namespace}0000000-0000-4000-8000-${String(seed * 1_000 + index).padStart(12, "0")}`;
}
