import type { TextVault } from "../application/ports/text-vault";
import { IsoDateTimeSchema } from "../domain/domain-primitives";
import {
  joinVaultPath,
  resolveFilePathConflict,
} from "../services/path-sanitizer";
import {
  normalizeWithVault,
  requireEntryKind,
  type LearningSessionLocation,
} from "./session-repository";

export interface StoredOrganizerOutput {
  readonly filePath: string;
  readonly content: string;
}

export class OrganizerOutputRepository {
  constructor(private readonly vault: TextVault) {}

  createSummary(
    location: LearningSessionLocation,
    generatedAt: string,
    markdown: string,
  ): Promise<StoredOrganizerOutput> {
    return this.createVersionedFile(
      location.outputsFolderPath,
      `learning-summary-${formatOutputTimestamp(generatedAt)}.md`,
      markdown,
    );
  }

  async createFailure(
    location: LearningSessionLocation,
    generatedAt: string,
    content: string,
  ): Promise<StoredOrganizerOutput> {
    requireEntryKind(this.vault, location.outputsFolderPath, "folder");
    const failedFolderPath = normalizeWithVault(
      this.vault,
      joinVaultPath(location.outputsFolderPath, "_failed"),
    );
    const kind = this.vault.getEntryKind(failedFolderPath);
    if (kind === null) {
      await this.vault.createFolder(failedFolderPath);
    } else {
      requireEntryKind(this.vault, failedFolderPath, "folder");
    }
    return this.createVersionedFile(
      failedFolderPath,
      `organizer-${formatOutputTimestamp(generatedAt)}.txt`,
      content,
    );
  }

  private async createVersionedFile(
    folderPath: string,
    fileName: string,
    content: string,
  ): Promise<StoredOrganizerOutput> {
    requireEntryKind(this.vault, folderPath, "folder");
    const desiredPath = normalizeWithVault(
      this.vault,
      joinVaultPath(folderPath, fileName),
    );
    const filePath = await resolveFilePathConflict(
      desiredPath,
      (path) => this.vault.getEntryKind(path) !== null,
    );
    await this.vault.createTextFile(filePath, content);
    return { filePath, content };
  }
}

export function formatOutputTimestamp(isoDateTime: string): string {
  const parsed = IsoDateTimeSchema.safeParse(isoDateTime);
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/u.exec(isoDateTime);
  if (!parsed.success || match === null) {
    throw new Error("Organizer output timestamp is invalid.");
  }
  return `${match[1]}${match[2]}${match[3]}-${match[4]}${match[5]}${match[6]}`;
}
