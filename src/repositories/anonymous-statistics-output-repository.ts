import type { TextVault } from "../application/ports/text-vault";
import {
  serializeAnonymousStatistics,
  type AnonymousStatistics,
} from "../application/services/anonymous-statistics";
import {
  joinVaultPath,
  normalizeVaultPath,
  resolveFilePathConflict,
} from "../services/path-sanitizer";
import { formatOutputTimestamp } from "./organizer-output-repository";
import { normalizeWithVault } from "./session-repository";

export const DEFAULT_ANONYMOUS_EXPORTS_ROOT = "AI Learning/Exports";

export interface StoredAnonymousStatistics {
  readonly filePath: string;
  readonly content: string;
  readonly statistics: AnonymousStatistics;
}

export class AnonymousStatisticsOutputRepository {
  private readonly exportsRoot: string;

  constructor(
    private readonly vault: TextVault,
    exportsRoot = DEFAULT_ANONYMOUS_EXPORTS_ROOT,
  ) {
    this.exportsRoot = normalizeWithVault(vault, exportsRoot);
  }

  async create(
    statistics: AnonymousStatistics,
    generatedAt: string,
  ): Promise<StoredAnonymousStatistics> {
    await ensureFolderTree(this.vault, this.exportsRoot);
    const desiredPath = normalizeWithVault(
      this.vault,
      joinVaultPath(
        this.exportsRoot,
        `learnbranch-anonymous-statistics-${formatOutputTimestamp(generatedAt)}.json`,
      ),
    );
    const filePath = await resolveFilePathConflict(
      desiredPath,
      (path) => this.vault.getEntryKind(path) !== null,
    );
    const content = serializeAnonymousStatistics(statistics);
    await this.vault.createTextFile(filePath, content);
    return { filePath, content, statistics };
  }
}

async function ensureFolderTree(
  vault: TextVault,
  folderPath: string,
): Promise<void> {
  const safeFolderPath = normalizeVaultPath(folderPath);
  const segments = safeFolderPath.split("/");
  let currentPath = "";
  for (const segment of segments) {
    currentPath = currentPath === "" ? segment : `${currentPath}/${segment}`;
    const kind = vault.getEntryKind(currentPath);
    if (kind === "file") {
      throw new Error("A file blocks the anonymous export folder.");
    }
    if (kind === null) await vault.createFolder(currentPath);
  }
}
