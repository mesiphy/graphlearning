import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { OrganizerInputBuilder } from "../src/application/services/organizer-input-builder";
import { LearningOrganizerService } from "../src/application/services/learning-organizer-service";
import { SessionMutex } from "../src/application/services/session-mutex";
import { OrganizeLearningSessionUseCase } from "../src/application/use-cases/organize-learning-session";
import type { LearningMapDraft } from "../src/domain/learning-map-draft";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import { NodeRepository } from "../src/repositories/node-repository";
import { OrganizerOutputRepository } from "../src/repositories/organizer-output-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import { FakeDeepSeekClient } from "./support/fake-deepseek-client";
import { FakeTextVault } from "./support/fake-text-vault";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const A_ID = "22222222-2222-4222-8222-222222222222";
const B_ID = "44444444-4444-4444-8444-444444444444";
const C_ID = "66666666-6666-4666-8666-666666666666";
const UNKNOWN_ID = "88888888-8888-4888-8888-888888888888";
const FIRST_TIME = "2026-07-23T10:15:30+08:00";
const SECOND_TIME = "2026-07-23T10:16:45+08:00";

const validFixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/organizer/learning-map.valid.json", import.meta.url),
    "utf8",
  ),
) as LearningMapDraft;

describe("P3 organize learning session", () => {
  it("repairs once, writes a versioned summary and never mutates node states", async () => {
    const setup = await createSession();
    const client = new FakeDeepSeekClient();
    client.enqueueSuccess("invalid first output");
    client.enqueueSuccess(JSON.stringify(validFixture));
    const useCase = createUseCase(setup, client, sequenceNow([FIRST_TIME, SECOND_TIME]));
    const nodesBefore = await setup.nodes.loadAll(setup.location, SESSION_ID);

    const preview = await useCase.preview({ folderPath: setup.location.folderPath });
    const first = await useCase.execute({
      folderPath: setup.location.folderPath,
    });

    expect(preview).toMatchObject({
      model: "deepseek-v4-pro",
      nodeCount: 3,
      truncatedNodeIds: [],
    });
    expect(first).toMatchObject({
      outcome: "ready",
      attemptCount: 2,
      model: "deepseek-v4-pro",
      nodeCount: 3,
    });
    if (first.outcome !== "ready") throw new Error("Expected a summary.");
    expect(first.summaryPath).toMatch(
      /outputs\/learning-summary-20260723-101530\.md$/u,
    );
    const firstMarkdown = await setup.vault.readTextFile(first.summaryPath);
    expect(firstMarkdown).toContain("## 建议学习顺序");
    expect(firstMarkdown).toContain(`learning_session: "${SESSION_ID}"`);
    expect(firstMarkdown).toContain(
      "[[AI Learning/Sessions/2026-07-23-organizer/nodes/02-b-question|来源：B question]]",
    );
    expect(client.calls).toHaveLength(2);
    expect(client.calls.every((call) => call.responseFormat === "json_object")).toBe(
      true,
    );
    expect(client.calls.every((call) => call.thinkingMode === "enabled")).toBe(true);
    expect(client.calls.every((call) => call.model === "deepseek-v4-pro")).toBe(true);

    const updatedSession = await setup.sessions.load(setup.location.folderPath);
    expect(updatedSession.session).toMatchObject({
      status: "organized",
      latestSummaryPath: first.summaryPath,
      updatedAt: FIRST_TIME,
    });
    const nodesAfter = await setup.nodes.loadAll(setup.location, SESSION_ID);
    expect(nodesAfter.map((record) => record.node)).toEqual(
      nodesBefore.map((record) => record.node),
    );
    expect(setup.vault.listFilesCalls.every((path) => path.endsWith("/nodes"))).toBe(
      true,
    );

    await setup.vault.processTextFile(
      first.summaryPath,
      (markdown) => `${markdown}\nUSER EDIT MUST SURVIVE\n`,
    );
    client.enqueueSuccess(JSON.stringify(validFixture));
    const second = await useCase.execute({
      folderPath: setup.location.folderPath,
    });
    if (second.outcome !== "ready") throw new Error("Expected a second summary.");

    expect(second.summaryPath).toMatch(
      /outputs\/learning-summary-20260723-101645\.md$/u,
    );
    expect(second.summaryPath).not.toBe(first.summaryPath);
    await expect(setup.vault.readTextFile(first.summaryPath)).resolves.toContain(
      "USER EDIT MUST SURVIVE",
    );
    await expect(setup.vault.readTextFile(second.summaryPath)).resolves.not.toContain(
      "USER EDIT MUST SURVIVE",
    );
    await expect(
      setup.sessions.load(setup.location.folderPath),
    ).resolves.toMatchObject({
      session: { latestSummaryPath: second.summaryPath },
    });
  });

  it("stores two invalid raw outputs under _failed without a formal summary", async () => {
    const setup = await createSession();
    const client = new FakeDeepSeekClient();
    const unknownSource = structuredClone(validFixture);
    unknownSource.keyInsights[0]!.sourceNodeIds = [UNKNOWN_ID];
    client.enqueueSuccess(JSON.stringify(unknownSource));
    client.enqueueSuccess("second invalid raw output");
    const useCase = createUseCase(setup, client, () => FIRST_TIME);

    const result = await useCase.execute({
      folderPath: setup.location.folderPath,
    });

    expect(result).toMatchObject({
      outcome: "invalid",
      attemptCount: 2,
    });
    if (result.outcome !== "invalid") throw new Error("Expected invalid output.");
    expect(result.issueCodes.includes("unknown_node_id")).toBe(true);
    expect(result.issueCodes.includes("invalid_json")).toBe(true);
    expect(result.failurePath).toMatch(
      /outputs\/_failed\/organizer-20260723-101530\.txt$/u,
    );
    const failure = await setup.vault.readTextFile(result.failurePath);
    expect(failure).toContain(UNKNOWN_ID);
    expect(failure).toContain("second invalid raw output");
    expect(failure).toContain("unknown_node_id");

    const storedSession = await setup.sessions.load(setup.location.folderPath);
    expect(storedSession.session.status).toBe("active");
    expect(storedSession.session.latestSummaryPath).toBeUndefined();
    const outputFiles = setup.vault
      .snapshot()
      .files.map(([path]) => path)
      .filter((path) => path.includes("/outputs/"));
    expect(outputFiles).toEqual([result.failurePath]);
  });
});

async function createSession(): Promise<{
  readonly vault: FakeTextVault;
  readonly sessions: SessionRepository;
  readonly nodes: NodeRepository;
  readonly outputs: OrganizerOutputRepository;
  readonly location: ReturnType<SessionRepository["locationFromFolder"]>;
}> {
  const vault = new FakeTextVault();
  const sessions = new SessionRepository(vault);
  const nodes = new NodeRepository(vault);
  const session: LearningSessionV1 = {
    schemaVersion: 1,
    id: SESSION_ID,
    title: "Organizer",
    rootNodeId: A_ID,
    status: "active",
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:00+08:00",
  };
  const stored = await sessions.create(session);
  const learningNodes = [
    createNode(A_ID, null, "A root", "A edited answer", "exploring"),
    createNode(B_ID, A_ID, "B question", "B answer", "uncertain"),
    createNode(C_ID, A_ID, "C branch", "C answer", "todo"),
  ];
  for (const [index, node] of learningNodes.entries()) {
    await nodes.create(stored.location, SESSION_ID, node, index + 1);
  }
  return {
    vault,
    sessions,
    nodes,
    outputs: new OrganizerOutputRepository(vault),
    location: stored.location,
  };
}

function createUseCase(
  setup: Awaited<ReturnType<typeof createSession>>,
  client: FakeDeepSeekClient,
  now: () => string,
): OrganizeLearningSessionUseCase {
  return new OrganizeLearningSessionUseCase(
    setup.sessions,
    setup.nodes,
    setup.outputs,
    new OrganizerInputBuilder(),
    new LearningOrganizerService(client),
    new SessionMutex(),
    () => "deepseek-v4-pro",
    now,
  );
}

function createNode(
  id: string,
  parentId: string | null,
  question: string,
  answerMarkdown: string,
  learningStatus: LearningNodeV1["learningStatus"],
): LearningNodeV1 {
  return {
    schemaVersion: 1,
    id,
    sessionId: SESSION_ID,
    parentId,
    question,
    answerMarkdown,
    userNotesMarkdown: "",
    questionType: parentId === null ? "root" : "deepening",
    learningStatus,
    generationStatus: "ready",
    requestId: "33333333-3333-4333-8333-333333333333",
    attemptCount: 1,
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:05+08:00",
    model: "deepseek-v4-flash",
    thinkingEnabled: false,
  };
}

function sequenceNow(values: readonly string[]): () => string {
  let index = 0;
  return () => {
    const value = values[index];
    index += 1;
    if (value === undefined) throw new Error("No deterministic time remains.");
    return value;
  };
}
