import { describe, expect, it } from "vitest";

import { loadLearningSessionTree } from "../src/application/services/load-learning-session-tree";
import { LearningTreeValidationError } from "../src/domain/learning-tree";
import { NodeRepository } from "../src/repositories/node-repository";
import { SessionRepository } from "../src/repositories/session-repository";
import { FakeTextVault } from "./support/fake-text-vault";
import {
  createP5SessionFixture,
  fixtureUuid,
  P5_FIXTURE_NODE_COUNTS,
  P5_FIXTURE_SESSION_ID,
} from "./support/p5-reliability-fixtures";

describe("P5 reliability fixtures", () => {
  it.each(P5_FIXTURE_NODE_COUNTS)(
    "round-trips and restarts the %i-node Markdown fixture",
    async (nodeCount) => {
      const fixture = createP5SessionFixture(nodeCount);
      const vault = new FakeTextVault();
      const sessions = new SessionRepository(vault);
      const nodes = new NodeRepository(vault);
      const stored = await sessions.create(fixture.session);
      for (const [index, node] of fixture.nodes.entries()) {
        await nodes.create(
          stored.location,
          P5_FIXTURE_SESSION_ID,
          node,
          index + 1,
        );
      }

      const restartedVault = new FakeTextVault(vault.snapshot());
      const startedAt = performance.now();
      const restored = await loadLearningSessionTree(
        new SessionRepository(restartedVault),
        new NodeRepository(restartedVault),
        stored.location.folderPath,
      );
      const durationMs = performance.now() - startedAt;

      expect(restored.tree.preorder).toHaveLength(nodeCount);
      expect(restored.nodeFiles).toHaveLength(nodeCount);
      expect(restored.tree.preorder[0]?.question).toBe("根问题 Root question");
      expect(
        restored.tree.preorder.some(
          (node) =>
            node.userNotesMarkdown === "用户补充 must survive restart",
        ),
      ).toBe(true);
      if (nodeCount === 50) expect(durationMs).toBeLessThan(1_000);
      expect(restartedVault.listFilesCalls).toEqual([
        stored.location.nodesFolderPath,
      ]);
    },
  );

  it("rejects damaged controlled boundaries without changing a byte", async () => {
    const setup = await persistFixture(1);
    const actualNodePath = setup.vault
      .snapshot()
      .files.map(([path]) => path)
      .find((path) => path.startsWith(`${setup.location.nodesFolderPath}/`));
    if (actualNodePath === undefined) throw new Error("Fixture node is missing.");
    await setup.vault.processTextFile(actualNodePath, (markdown) =>
      markdown.replace("<!-- learnbranch:answer:end -->", ""),
    );
    const corrupted = await setup.vault.readTextFile(actualNodePath);

    await expect(
      loadLearningSessionTree(
        setup.sessions,
        setup.nodes,
        setup.location.folderPath,
      ),
    ).rejects.toMatchObject({ code: "damaged_boundaries" });
    await expect(setup.vault.readTextFile(actualNodePath)).resolves.toBe(
      corrupted,
    );
  });

  it("rejects missing parents and duplicate IDs without writing repairs", async () => {
    const fixture = createP5SessionFixture(10);
    const vault = new FakeTextVault();
    const sessions = new SessionRepository(vault);
    const nodes = new NodeRepository(vault);
    const stored = await sessions.create(fixture.session);
    const missingParentNode = {
      ...fixture.nodes[1]!,
      parentId: "90000000-0000-4000-8000-000000000099",
    };
    await nodes.create(stored.location, fixture.session.id, fixture.nodes[0]!, 1);
    await nodes.create(stored.location, fixture.session.id, missingParentNode, 2);
    const duplicate = {
      ...fixture.nodes[1]!,
      question: "Duplicate ID fixture",
    };
    await nodes.create(stored.location, fixture.session.id, duplicate, 3);
    const before = structuredClone(vault.snapshot());

    let error: unknown;
    try {
      await loadLearningSessionTree(sessions, nodes, stored.location.folderPath);
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(LearningTreeValidationError);
    expect((error as LearningTreeValidationError).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "duplicate_node_id" }),
        expect.objectContaining({ code: "missing_parent" }),
      ]),
    );
    expect(vault.snapshot()).toEqual(before);
  });

  it("rejects damaged session frontmatter without rewriting it", async () => {
    const setup = await persistFixture(1);
    await setup.vault.processTextFile(
      setup.location.sessionFilePath,
      (markdown) => markdown.replace(/^root_node_id:.*\n/mu, ""),
    );
    const corrupted = await setup.vault.readTextFile(
      setup.location.sessionFilePath,
    );

    await expect(
      setup.sessions.load(setup.location.folderPath),
    ).rejects.toMatchObject({ code: "invalid_domain_data" });
    await expect(
      setup.vault.readTextFile(setup.location.sessionFilePath),
    ).resolves.toBe(corrupted);
  });

  it("keeps deterministic fixture UUIDs unique through 50 nodes", () => {
    const ids = Array.from({ length: 50 }, (_, index) => fixtureUuid(index + 1));
    expect(new Set(ids).size).toBe(50);
  });
});

async function persistFixture(
  nodeCount: (typeof P5_FIXTURE_NODE_COUNTS)[number],
): Promise<{
  readonly vault: FakeTextVault;
  readonly sessions: SessionRepository;
  readonly nodes: NodeRepository;
  readonly location: ReturnType<SessionRepository["locationFromFolder"]>;
}> {
  const fixture = createP5SessionFixture(nodeCount);
  const vault = new FakeTextVault();
  const sessions = new SessionRepository(vault);
  const nodes = new NodeRepository(vault);
  const stored = await sessions.create(fixture.session);
  for (const [index, node] of fixture.nodes.entries()) {
    await nodes.create(stored.location, fixture.session.id, node, index + 1);
  }
  return { vault, sessions, nodes, location: stored.location };
}
