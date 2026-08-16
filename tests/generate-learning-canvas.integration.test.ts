import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { SessionMutex } from "../src/application/services/session-mutex";
import { GenerateLearningCanvasUseCase } from "../src/application/use-cases/generate-learning-canvas";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import { CanvasWriter } from "../src/infrastructure/canvas/canvas-writer";
import { parseJsonCanvasJson } from "../src/infrastructure/canvas/json-canvas";
import { CanvasOutputRepository } from "../src/repositories/canvas-output-repository";
import { NodeRepository } from "../src/repositories/node-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import { FakeTextVault } from "./support/fake-text-vault";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const ROOT_ID = "22222222-2222-4222-8222-222222222222";
const FIRST_CHILD_ID = "44444444-4444-4444-8444-444444444444";
const SECOND_CHILD_ID = "55555555-5555-4555-8555-555555555555";
const GENERATED_AT = "2026-07-23T10:15:30+08:00";
const SMOKE_FOLDER =
  "AI Learning/Sessions/2099-12-31-learnbranch-p4-smoke";

describe("P4 generate learning Canvas with Fake Vault", () => {
  it("versions snapshots, preserves user movement and updates only latest_canvas", async () => {
    const setup = await createSession();
    const useCase = new GenerateLearningCanvasUseCase(
      setup.sessions,
      setup.nodes,
      new CanvasOutputRepository(setup.vault),
      new CanvasWriter(),
      new SessionMutex(),
      () => GENERATED_AT,
    );
    const nodeContentsBefore = await readNodeContents(setup);

    const first = await useCase.execute({
      folderPath: setup.location.folderPath,
    });

    expect(first).toMatchObject({
      learningNodeCount: 3,
      canvasNodeCount: 4,
      edgeCount: 3,
      includesSummary: true,
    });
    expect(first.canvasPath).toMatch(
      /outputs\/learning-map-20260723-101530\.canvas$/u,
    );
    const firstCanvas = parseJsonCanvasJson(
      await setup.vault.readTextFile(first.canvasPath),
    );
    expect(firstCanvas.nodes?.map((node) => node.type === "file" && node.file))
      .toEqual([
        setup.nodeFiles[0]!.filePath,
        setup.nodeFiles[1]!.filePath,
        setup.nodeFiles[2]!.filePath,
        setup.summaryPath,
      ]);
    expect(firstCanvas.edges?.map((edge) => edge.label)).toEqual([
      "澄清",
      "应用",
      "学习总结",
    ]);
    await expect(
      setup.sessions.load(setup.location.folderPath),
    ).resolves.toMatchObject({
      session: {
        latestSummaryPath: setup.summaryPath,
        latestCanvasPath: first.canvasPath,
        status: "organized",
      },
    });

    await setup.vault.processTextFile(first.canvasPath, (content) => {
      const moved = parseJsonCanvasJson(content);
      const firstNode = moved.nodes?.[0];
      if (firstNode === undefined) throw new Error("Missing Canvas test node.");
      firstNode.x = 12_345;
      return `${JSON.stringify(moved, null, 2)}\n`;
    });
    const movedFirstCanvas = await setup.vault.readTextFile(first.canvasPath);

    const second = await useCase.execute({
      folderPath: setup.location.folderPath,
    });

    expect(second.canvasPath).toMatch(
      /outputs\/learning-map-20260723-101530-2\.canvas$/u,
    );
    expect(second.canvasPath).not.toBe(first.canvasPath);
    await expect(setup.vault.readTextFile(first.canvasPath)).resolves.toBe(
      movedFirstCanvas,
    );
    expect(
      parseJsonCanvasJson(
        await setup.vault.readTextFile(second.canvasPath),
      ).nodes?.[0]?.x,
    ).toBe(0);
    await expect(
      setup.sessions.load(setup.location.folderPath),
    ).resolves.toMatchObject({
      session: {
        latestSummaryPath: setup.summaryPath,
        latestCanvasPath: second.canvasPath,
        status: "organized",
      },
    });

    expect(await readNodeContents(setup)).toEqual(nodeContentsBefore);
    await expect(setup.vault.readTextFile(setup.summaryPath)).resolves.toBe(
      "# Existing user summary\n",
    );
    expect(
      setup.vault.listFilesCalls.every((path) => path === setup.location.nodesFolderPath),
    ).toBe(true);
    expect(
      setup.vault.processTextFileCalls.some((path) =>
        path.startsWith(`${setup.location.nodesFolderPath}/`),
      ),
    ).toBe(false);
  });

  it("loads the isolated Obsidian smoke fixture and generates a valid snapshot", async () => {
    const vault = createSmokeFixtureVault();
    const sessions = new SessionRepository(vault);
    const nodes = new NodeRepository(vault);
    const useCase = new GenerateLearningCanvasUseCase(
      sessions,
      nodes,
      new CanvasOutputRepository(vault),
      new CanvasWriter(),
      new SessionMutex(),
      () => "2026-07-24T15:10:00+08:00",
    );

    const result = await useCase.execute({ folderPath: SMOKE_FOLDER });
    const canvas = parseJsonCanvasJson(
      await vault.readTextFile(result.canvasPath),
    );

    expect(result).toMatchObject({
      learningNodeCount: 3,
      canvasNodeCount: 4,
      edgeCount: 3,
      includesSummary: true,
    });
    expect(canvas.edges?.map((edge) => edge.label)).toEqual([
      "澄清",
      "应用",
      "学习总结",
    ]);
  });
});

async function createSession(): Promise<{
  readonly vault: FakeTextVault;
  readonly sessions: SessionRepository;
  readonly nodes: NodeRepository;
  readonly location: ReturnType<SessionRepository["locationFromFolder"]>;
  readonly nodeFiles: readonly Awaited<ReturnType<NodeRepository["create"]>>[];
  readonly summaryPath: string;
}> {
  const vault = new FakeTextVault();
  const sessions = new SessionRepository(vault);
  const nodes = new NodeRepository(vault);
  const session: LearningSessionV1 = {
    schemaVersion: 1,
    id: SESSION_ID,
    title: "Canvas integration",
    rootNodeId: ROOT_ID,
    status: "organized",
    latestSummaryPath:
      "AI Learning/Sessions/2026-07-23-canvas-integration/outputs/learning-summary-20260723-100000.md",
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T10:00:00+08:00",
  };
  const stored = await sessions.create(session);
  const summaryPath = `${stored.location.outputsFolderPath}/learning-summary-20260723-100000.md`;
  expect(summaryPath).toBe(session.latestSummaryPath);
  await vault.createTextFile(summaryPath, "# Existing user summary\n");
  const learningNodes = [
    createNode(ROOT_ID, null, "Root", "root"),
    createNode(FIRST_CHILD_ID, ROOT_ID, "Clarify", "clarification"),
    createNode(SECOND_CHILD_ID, ROOT_ID, "Apply", "application"),
  ];
  const nodeFiles = [];
  for (const [index, node] of learningNodes.entries()) {
    nodeFiles.push(
      await nodes.create(stored.location, SESSION_ID, node, index + 1),
    );
  }
  return {
    vault,
    sessions,
    nodes,
    location: stored.location,
    nodeFiles,
    summaryPath,
  };
}

function createNode(
  id: string,
  parentId: string | null,
  question: string,
  questionType: LearningNodeV1["questionType"],
): LearningNodeV1 {
  return {
    schemaVersion: 1,
    id,
    sessionId: SESSION_ID,
    parentId,
    question,
    answerMarkdown: `Answer: ${question}`,
    userNotesMarkdown: "",
    questionType,
    learningStatus: "exploring",
    generationStatus: "ready",
    requestId: "33333333-3333-4333-8333-333333333333",
    attemptCount: 1,
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:05+08:00",
    model: "deepseek-v4-flash",
    thinkingEnabled: false,
  };
}

async function readNodeContents(
  setup: Awaited<ReturnType<typeof createSession>>,
): Promise<readonly string[]> {
  return Promise.all(
    setup.nodeFiles.map((record) => setup.vault.readTextFile(record.filePath)),
  );
}

function createSmokeFixtureVault(): FakeTextVault {
  const fixtureFiles = [
    "session.md",
    "nodes/01-root.md",
    "nodes/02-clarification.md",
    "nodes/03-application.md",
    "outputs/learning-summary-20260724-150000.md",
  ] as const;
  return new FakeTextVault({
    folders: [
      "",
      "AI Learning",
      "AI Learning/Sessions",
      SMOKE_FOLDER,
      `${SMOKE_FOLDER}/nodes`,
      `${SMOKE_FOLDER}/outputs`,
    ],
    files: fixtureFiles.map((relativePath) => [
      `${SMOKE_FOLDER}/${relativePath}`,
      readFileSync(
        new URL(
          `./fixtures/obsidian/p4-smoke/${relativePath}`,
          import.meta.url,
        ),
        "utf8",
      ),
    ]),
  });
}
