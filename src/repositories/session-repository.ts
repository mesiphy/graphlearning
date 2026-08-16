import type { TextVault } from "../application/ports/text-vault";
import {
  parseSessionMarkdown,
  renderSessionMarkdown,
  updateSessionMarkdown,
} from "../codecs/session-markdown-codec";
import type { LearningSessionV1 } from "../domain/learning-session";
import { MarkdownSchemaMigrator } from "../migrations/markdown-schema-migrator";
import {
  createSessionFolderName,
  joinVaultPath,
  normalizeVaultPath,
  resolveFolderPathConflict,
} from "../services/path-sanitizer";
import { RepositoryError } from "./repository-errors";

export const DEFAULT_SESSIONS_ROOT = "AI Learning/Sessions";

export interface LearningSessionLocation {
  readonly folderPath: string;
  readonly sessionFilePath: string;
  readonly nodesFolderPath: string;
  readonly outputsFolderPath: string;
}

export interface StoredLearningSession {
  readonly location: LearningSessionLocation;
  readonly session: LearningSessionV1;
}

export class SessionRepository {
  private readonly sessionsRoot: string;

  constructor(
    private readonly vault: TextVault,
    sessionsRoot = DEFAULT_SESSIONS_ROOT,
    private readonly migrator = new MarkdownSchemaMigrator(),
  ) {
    this.sessionsRoot = normalizeWithVault(vault, sessionsRoot);
  }

  async create(session: LearningSessionV1): Promise<StoredLearningSession> {
    const markdown = renderSessionMarkdown(session);
    await ensureFolderTree(this.vault, this.sessionsRoot);

    const desiredFolderPath = normalizeWithVault(
      this.vault,
      joinVaultPath(
        this.sessionsRoot,
        createSessionFolderName(session.createdAt, session.title),
      ),
    );
    const folderPath = await resolveFolderPathConflict(
      desiredFolderPath,
      (path) => this.vault.getEntryKind(path) !== null,
    );
    const location = this.locationFromFolder(folderPath);

    await this.vault.createFolder(location.folderPath);
    await this.vault.createFolder(location.nodesFolderPath);
    await this.vault.createFolder(location.outputsFolderPath);
    await this.vault.createTextFile(location.sessionFilePath, markdown);

    return { location, session };
  }

  async load(folderPath: string): Promise<StoredLearningSession> {
    const location = this.locationFromFolder(folderPath);
    requireEntryKind(this.vault, location.folderPath, "folder");
    requireEntryKind(this.vault, location.sessionFilePath, "file");

    const markdown = await this.vault.readTextFile(location.sessionFilePath);
    const migrated = this.migrator.migrate(markdown, "session");
    return {
      location,
      session: parseSessionMarkdown(migrated.markdown),
    };
  }

  async update(
    folderPath: string,
    transform: (session: LearningSessionV1) => LearningSessionV1,
  ): Promise<StoredLearningSession> {
    const location = this.locationFromFolder(folderPath);
    requireEntryKind(this.vault, location.sessionFilePath, "file");
    let updatedSession: LearningSessionV1 | undefined;

    await this.vault.processTextFile(location.sessionFilePath, (currentMarkdown) => {
      const migrated = this.migrator.migrate(currentMarkdown, "session");
      const current = parseSessionMarkdown(migrated.markdown);
      const next = transform(current);
      assertSessionIdentityUnchanged(current, next);
      const updatedMarkdown = updateSessionMarkdown(migrated.markdown, next);
      updatedSession = parseSessionMarkdown(updatedMarkdown);
      return updatedMarkdown;
    });

    if (updatedSession === undefined) {
      throw new RepositoryError(
        "file_not_found",
        "The session file could not be updated.",
        location.sessionFilePath,
      );
    }
    return { location, session: updatedSession };
  }

  listSessionFolders(): readonly string[] {
    const kind = this.vault.getEntryKind(this.sessionsRoot);
    if (kind === null) return [];
    requireEntryKind(this.vault, this.sessionsRoot, "folder");
    return [...this.vault.listFolders(this.sessionsRoot)].sort(comparePaths);
  }

  locationFromFolder(folderPath: string): LearningSessionLocation {
    const normalizedFolderPath = normalizeWithVault(this.vault, folderPath);
    return {
      folderPath: normalizedFolderPath,
      sessionFilePath: normalizeWithVault(
        this.vault,
        joinVaultPath(normalizedFolderPath, "session.md"),
      ),
      nodesFolderPath: normalizeWithVault(
        this.vault,
        joinVaultPath(normalizedFolderPath, "nodes"),
      ),
      outputsFolderPath: normalizeWithVault(
        this.vault,
        joinVaultPath(normalizedFolderPath, "outputs"),
      ),
    };
  }
}

function comparePaths(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function normalizeWithVault(vault: TextVault, path: string): string {
  const safePath = normalizeVaultPath(path);
  return normalizeVaultPath(vault.normalizePath(safePath));
}

export function requireEntryKind(
  vault: TextVault,
  path: string,
  expectedKind: "file" | "folder",
): void {
  const actualKind = vault.getEntryKind(path);
  if (actualKind === expectedKind) return;
  if (actualKind === null) {
    throw new RepositoryError(
      expectedKind === "file" ? "file_not_found" : "folder_not_found",
      expectedKind === "file"
        ? "The required Vault file does not exist."
        : "The required Vault folder does not exist.",
      path,
    );
  }
  throw new RepositoryError(
    "path_type_conflict",
    "A Vault path has an unexpected entry type.",
    path,
  );
}

async function ensureFolderTree(vault: TextVault, folderPath: string): Promise<void> {
  const segments = folderPath.split("/");
  let currentPath = "";
  for (const segment of segments) {
    currentPath = currentPath === "" ? segment : `${currentPath}/${segment}`;
    const kind = vault.getEntryKind(currentPath);
    if (kind === "file") {
      throw new RepositoryError(
        "path_type_conflict",
        "A file blocks the required session folder path.",
        currentPath,
      );
    }
    if (kind === null) await vault.createFolder(currentPath);
  }
}

function assertSessionIdentityUnchanged(
  current: LearningSessionV1,
  next: LearningSessionV1,
): void {
  if (
    next.id !== current.id ||
    next.rootNodeId !== current.rootNodeId ||
    next.createdAt !== current.createdAt
  ) {
    throw new RepositoryError(
      "immutable_identity_changed",
      "Session identity fields cannot be changed by an update.",
    );
  }
}
