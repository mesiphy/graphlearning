import type { TextVault } from "../application/ports/text-vault";
import {
  parseNodeMarkdown,
  renderNodeMarkdown,
  updateNodeMarkdown,
  type NodeCodecWarning,
} from "../codecs/node-markdown-codec";
import type { LearningNodeV1 } from "../domain/learning-node";
import type { LearningSessionV1 } from "../domain/learning-session";
import { MarkdownSchemaMigrator } from "../migrations/markdown-schema-migrator";
import {
  createNodeFileName,
  joinVaultPath,
  resolveFilePathConflict,
} from "../services/path-sanitizer";
import { RepositoryError } from "./repository-errors";
import {
  normalizeWithVault,
  requireEntryKind,
  type LearningSessionLocation,
} from "./session-repository";

export interface StoredLearningNode {
  readonly filePath: string;
  readonly node: LearningNodeV1;
  readonly writable: boolean;
  readonly warnings: readonly NodeCodecWarning[];
}

export class NodeRepository {
  constructor(
    private readonly vault: TextVault,
    private readonly migrator = new MarkdownSchemaMigrator(),
  ) {}

  async create(
    location: LearningSessionLocation,
    sessionId: LearningSessionV1["id"],
    node: LearningNodeV1,
    displayOrder: number,
  ): Promise<StoredLearningNode> {
    assertNodeSession(node, sessionId);
    const markdown = renderNodeMarkdown(node);
    requireEntryKind(this.vault, location.nodesFolderPath, "folder");

    const desiredPath = normalizeWithVault(
      this.vault,
      joinVaultPath(
        location.nodesFolderPath,
        createNodeFileName(displayOrder, node.question),
      ),
    );
    const filePath = await resolveFilePathConflict(
      desiredPath,
      (path) => this.vault.getEntryKind(path) !== null,
    );
    await this.vault.createTextFile(filePath, markdown);
    return { filePath, node, writable: true, warnings: [] };
  }

  async loadAll(
    location: LearningSessionLocation,
    sessionId: LearningSessionV1["id"],
  ): Promise<readonly StoredLearningNode[]> {
    requireEntryKind(this.vault, location.nodesFolderPath, "folder");
    const filePaths = this.vault
      .listFiles(location.nodesFolderPath)
      .filter((path) => path.toLocaleLowerCase("en-US").endsWith(".md"));
    filePaths.sort(comparePaths);

    return Promise.all(
      filePaths.map(async (filePath) => {
        const normalizedPath = normalizeWithVault(this.vault, filePath);
        const markdown = await this.vault.readTextFile(normalizedPath);
        const migrated = this.migrator.migrate(markdown, "node");
        const parsed = parseNodeMarkdown(migrated.markdown);
        assertNodeSession(parsed.node, sessionId, normalizedPath);
        return {
          filePath: normalizedPath,
          node: parsed.node,
          writable: parsed.writable,
          warnings: parsed.warnings,
        };
      }),
    );
  }

  async update(
    filePath: string,
    sessionId: LearningSessionV1["id"],
    transform: (node: LearningNodeV1) => LearningNodeV1,
  ): Promise<StoredLearningNode> {
    const normalizedPath = normalizeWithVault(this.vault, filePath);
    requireEntryKind(this.vault, normalizedPath, "file");
    let updatedNode: StoredLearningNode | undefined;

    await this.vault.processTextFile(normalizedPath, (currentMarkdown) => {
      const migrated = this.migrator.migrate(currentMarkdown, "node");
      const current = parseNodeMarkdown(migrated.markdown);
      assertNodeSession(current.node, sessionId, normalizedPath);
      const next = transform(current.node);
      assertNodeIdentityUnchanged(current.node, next);
      assertNodeSession(next, sessionId, normalizedPath);
      const updatedMarkdown = updateNodeMarkdown(migrated.markdown, next);
      const parsed = parseNodeMarkdown(updatedMarkdown);
      updatedNode = {
        filePath: normalizedPath,
        node: parsed.node,
        writable: parsed.writable,
        warnings: parsed.warnings,
      };
      return updatedMarkdown;
    });

    if (updatedNode === undefined) {
      throw new RepositoryError(
        "file_not_found",
        "The node file could not be updated.",
        normalizedPath,
      );
    }
    return updatedNode;
  }
}

function assertNodeSession(
  node: LearningNodeV1,
  sessionId: LearningSessionV1["id"],
  path?: string,
): void {
  if (node.sessionId !== sessionId) {
    throw new RepositoryError(
      "session_mismatch",
      "A node belongs to a different learning session.",
      path,
    );
  }
}

function assertNodeIdentityUnchanged(
  current: LearningNodeV1,
  next: LearningNodeV1,
): void {
  if (
    next.id !== current.id ||
    next.sessionId !== current.sessionId ||
    next.parentId !== current.parentId ||
    next.createdAt !== current.createdAt
  ) {
    throw new RepositoryError(
      "immutable_identity_changed",
      "Node identity and parent fields cannot be changed by an update.",
    );
  }
}

function comparePaths(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}
