import type { TextVault } from "../application/ports/text-vault";
import type { JsonCanvas } from "../infrastructure/canvas/json-canvas";
import { serializeJsonCanvas } from "../infrastructure/canvas/json-canvas";
import {
  joinVaultPath,
  resolveFilePathConflict,
} from "../services/path-sanitizer";
import { formatOutputTimestamp } from "./organizer-output-repository";
import {
  normalizeWithVault,
  requireEntryKind,
  type LearningSessionLocation,
} from "./session-repository";

export interface StoredCanvasOutput {
  readonly filePath: string;
  readonly canvas: JsonCanvas;
  readonly content: string;
}

export class CanvasOutputRepository {
  constructor(private readonly vault: TextVault) {}

  async createCanvas(
    location: LearningSessionLocation,
    generatedAt: string,
    canvas: JsonCanvas,
  ): Promise<StoredCanvasOutput> {
    requireEntryKind(this.vault, location.outputsFolderPath, "folder");
    const desiredPath = normalizeWithVault(
      this.vault,
      joinVaultPath(
        location.outputsFolderPath,
        `learning-map-${formatOutputTimestamp(generatedAt)}.canvas`,
      ),
    );
    const filePath = await resolveFilePathConflict(
      desiredPath,
      (path) => this.vault.getEntryKind(path) !== null,
    );
    const content = serializeJsonCanvas(canvas);
    await this.vault.createTextFile(filePath, content);
    return { filePath, canvas, content };
  }
}
