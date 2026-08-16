import { describe, expect, it } from "vitest";

import { loadLearningSessionTree } from "../src/application/services/load-learning-session-tree";
import { parseMarkdownDocument } from "../src/codecs/frontmatter-codec";
import { LearningTreeValidationError } from "../src/domain/learning-tree";
import type { LearningNodeV1 } from "../src/domain/learning-node";
import type { LearningSessionV1 } from "../src/domain/learning-session";
import { MarkdownMigrationError } from "../src/migrations/markdown-schema-migrator";
import { NodeRepository } from "../src/repositories/node-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import { joinVaultPath } from "../src/services/path-sanitizer";
import { FakeTextVault } from "./support/fake-text-vault";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const ROOT_ID = "22222222-2222-4222-8222-222222222222";
const FIRST_CHILD_ID = "44444444-4444-4444-8444-444444444444";
const GRANDCHILD_ID = "55555555-5555-4555-8555-555555555555";

describe("SessionRepository and NodeRepository", () => {
  it("creates a session layout and restores the same three-node tree after restart", async () => {
    const vault = new FakeTextVault();
    const sessionRepository = new SessionRepository(vault);
    const nodeRepository = new NodeRepository(vault);
    const session = createSession();

    const storedSession = await sessionRepository.create(session);
    const { location } = storedSession;
    expect(location.folderPath).toBe(
      "AI Learning/Sessions/2026-07-23-transformer-入门",
    );
    expect(vault.getEntryKind(location.sessionFilePath)).toBe("file");
    expect(vault.getEntryKind(location.nodesFolderPath)).toBe("folder");
    expect(vault.getEntryKind(location.outputsFolderPath)).toBe("folder");

    const rootRecord = await nodeRepository.create(
      location,
      session.id,
      createRoot(),
      1,
    );
    await nodeRepository.create(
      location,
      session.id,
      createChild(FIRST_CHILD_ID, ROOT_ID, "Q、K、V 各自负责什么？"),
      2,
    );
    await nodeRepository.create(
      location,
      session.id,
      createChild(GRANDCHILD_ID, FIRST_CHILD_ID, "如何手算一个注意力头？"),
      3,
    );

    await vault.processTextFile(location.sessionFilePath, (markdown) =>
      `${markdown.replace(
        "schema_version: 1",
        'schema_version: 1\nuser_color: "blue"',
      ).trimEnd()}\n\n用户会话备注。\n`,
    );
    await vault.processTextFile(rootRecord.filePath, (markdown) =>
      `${markdown.replace(
        "schema_version: 1",
        "schema_version: 1\nuser_rating: 5",
      ).trimEnd()}\n\n用户节点页脚。\n`,
    );

    await sessionRepository.update(location.folderPath, (current) => ({
      ...current,
      status: "organized",
      updatedAt: "2026-07-23T09:10:00+08:00",
    }));
    await nodeRepository.update(rootRecord.filePath, session.id, (current) => ({
      ...current,
      answerMarkdown: "用户编辑后的回答。\n\n仍然是可读 Markdown。",
      learningStatus: "understood",
      updatedAt: "2026-07-23T09:10:00+08:00",
    }));

    await vault.createFolder("Unrelated");
    await vault.createTextFile("Unrelated/broken.md", "not frontmatter");
    const nestedFolder = joinVaultPath(location.nodesFolderPath, "nested");
    await vault.createFolder(nestedFolder);
    await vault.createTextFile(
      joinVaultPath(nestedFolder, "also-broken.md"),
      "not frontmatter",
    );

    const restartedVault = new FakeTextVault(vault.snapshot());
    const restartedSessions = new SessionRepository(restartedVault);
    const restartedNodes = new NodeRepository(restartedVault);
    const restored = await loadLearningSessionTree(
      restartedSessions,
      restartedNodes,
      location.folderPath,
    );

    expect(restartedVault.listFilesCalls).toEqual([location.nodesFolderPath]);
    expect(restored.tree.preorder.map((node) => node.id)).toEqual([
      ROOT_ID,
      FIRST_CHILD_ID,
      GRANDCHILD_ID,
    ]);
    expect(restored.tree.session.status).toBe("organized");
    expect(restored.tree.root.learningStatus).toBe("understood");
    expect(restored.tree.root.answerMarkdown).toBe(
      "用户编辑后的回答。\n\n仍然是可读 Markdown。",
    );

    const restoredSessionMarkdown = await restartedVault.readTextFile(
      location.sessionFilePath,
    );
    const restoredRootMarkdown = await restartedVault.readTextFile(
      rootRecord.filePath,
    );
    expect(
      parseMarkdownDocument(restoredSessionMarkdown).frontmatter.user_color,
    ).toBe("blue");
    expect(parseMarkdownDocument(restoredRootMarkdown).frontmatter.user_rating).toBe(
      5,
    );
    expect(restoredSessionMarkdown).toContain("用户会话备注。");
    expect(restoredRootMarkdown).toContain("用户节点页脚。");
    expect(restartedVault.normalizePathCalls.length).toBeGreaterThan(0);
  });

  it("does not overwrite files when a persisted graph contains a cycle", async () => {
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const nodes = new NodeRepository(vault);
    const session = createSession();
    const { location } = await sessions.create(session);
    await nodes.create(location, session.id, createRoot(), 1);
    await nodes.create(
      location,
      session.id,
      createChild(
        "66666666-6666-4666-8666-666666666666",
        "77777777-7777-4777-8777-777777777777",
        "Cycle A",
      ),
      2,
    );
    await nodes.create(
      location,
      session.id,
      createChild(
        "77777777-7777-4777-8777-777777777777",
        "66666666-6666-4666-8666-666666666666",
        "Cycle B",
      ),
      3,
    );
    const before = vault.snapshot();

    await expect(
      loadLearningSessionTree(sessions, nodes, location.folderPath),
    ).rejects.toBeInstanceOf(LearningTreeValidationError);

    expect(vault.snapshot()).toEqual(before);
    expect(vault.processTextFileCalls).toEqual([]);
  });

  it("leaves a damaged controlled node byte-for-byte unchanged", async () => {
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const nodes = new NodeRepository(vault);
    const session = createSession();
    const { location } = await sessions.create(session);
    const root = await nodes.create(location, session.id, createRoot(), 1);
    await vault.processTextFile(root.filePath, (markdown) =>
      markdown.replace("<!-- learnbranch:answer:end -->", ""),
    );
    const damaged = await vault.readTextFile(root.filePath);

    await expect(
      nodes.update(root.filePath, session.id, (node) => ({
        ...node,
        learningStatus: "understood",
      })),
    ).rejects.toMatchObject({ code: "damaged_boundaries" });

    await expect(vault.readTextFile(root.filePath)).resolves.toBe(damaged);
  });

  it("rejects a future session schema without writing it", async () => {
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const { location } = await sessions.create(createSession());
    await vault.processTextFile(location.sessionFilePath, (markdown) =>
      markdown.replace("schema_version: 1", "schema_version: 2"),
    );
    const future = await vault.readTextFile(location.sessionFilePath);

    await expect(sessions.load(location.folderPath)).rejects.toMatchObject({
      name: MarkdownMigrationError.name,
      code: "future_schema_version",
    });
    await expect(vault.readTextFile(location.sessionFilePath)).resolves.toBe(future);
  });
});

function createSession(): LearningSessionV1 {
  return {
    schemaVersion: 1,
    id: SESSION_ID,
    title: "Transformer 入门",
    rootNodeId: ROOT_ID,
    status: "active",
    sourceNotePath: "课程/Transformer.md",
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:00+08:00",
  };
}

function createRoot(): LearningNodeV1 {
  return {
    ...createNodeBase(ROOT_ID, "为什么要缩放点积注意力？"),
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
    answerMarkdown: `回答：${question}`,
    sourceExcerpt: "课程原文摘录。",
    userNotesMarkdown: "我的补充。",
    questionType: "root",
    learningStatus: "exploring",
    generationStatus: "ready",
    requestId: "33333333-3333-4333-8333-333333333333",
    attemptCount: 1,
    sourceNotePath: "课程/Transformer.md",
    createdAt: "2026-07-23T09:00:00+08:00",
    updatedAt: "2026-07-23T09:00:05+08:00",
    model: "deepseek-chat",
    thinkingEnabled: false,
    usage: { promptTokens: 120, completionTokens: 30 },
  };
}
