import { z } from "zod";

import type { TextVault } from "../ports/text-vault";
import { loadLearningSessionTree } from "./load-learning-session-tree";
import type { NodeRepository } from "../../repositories/node-repository";
import type { SessionRepository } from "../../repositories/session-repository";

export const ANONYMOUS_STATISTICS_SCHEMA_VERSION = 1;

export const AnonymousStatisticsSchema = z
  .object({
    schemaVersion: z.literal(ANONYMOUS_STATISTICS_SCHEMA_VERSION),
    sessionCount: z.number().int().nonnegative(),
    averageNodeCount: z.number().nonnegative(),
    organizeCount: z.number().int().nonnegative(),
    canvasCount: z.number().int().nonnegative(),
    sessionsWithAtLeastThreeBranches: z.number().int().nonnegative(),
    failedNodeCount: z.number().int().nonnegative(),
    skippedCorruptSessionCount: z.number().int().nonnegative(),
  })
  .strict();

export type AnonymousStatistics = z.infer<typeof AnonymousStatisticsSchema>;

export class AnonymousStatisticsCollector {
  constructor(
    private readonly vault: TextVault,
    private readonly sessionRepository: SessionRepository,
    private readonly nodeRepository: NodeRepository,
  ) {}

  async collect(): Promise<AnonymousStatistics> {
    let sessionCount = 0;
    let totalNodeCount = 0;
    let organizeCount = 0;
    let canvasCount = 0;
    let sessionsWithAtLeastThreeBranches = 0;
    let failedNodeCount = 0;
    let skippedCorruptSessionCount = 0;

    for (const folderPath of this.sessionRepository.listSessionFolders()) {
      try {
        const loaded = await loadLearningSessionTree(
          this.sessionRepository,
          this.nodeRepository,
          folderPath,
        );
        const nodeCount = loaded.tree.preorder.length;
        sessionCount += 1;
        totalNodeCount += nodeCount;
        if (nodeCount - 1 >= 3) sessionsWithAtLeastThreeBranches += 1;
        failedNodeCount += loaded.tree.preorder.filter(
          (node) => node.generationStatus === "failed",
        ).length;

        const outputFiles =
          this.vault.getEntryKind(loaded.location.outputsFolderPath) === "folder"
            ? this.vault.listFiles(loaded.location.outputsFolderPath)
            : [];
        organizeCount += outputFiles.filter((path) =>
          /(?:^|\/)learning-summary-\d{8}-\d{6}(?:-\d+)?\.md$/u.test(path),
        ).length;
        canvasCount += outputFiles.filter((path) =>
          /(?:^|\/)learning-map-\d{8}-\d{6}(?:-\d+)?\.canvas$/u.test(path),
        ).length;
      } catch {
        // A corrupt session contributes only to the anonymous skipped count.
        skippedCorruptSessionCount += 1;
      }
    }

    return AnonymousStatisticsSchema.parse({
      schemaVersion: ANONYMOUS_STATISTICS_SCHEMA_VERSION,
      sessionCount,
      averageNodeCount:
        sessionCount === 0
          ? 0
          : roundToTwoDecimalPlaces(totalNodeCount / sessionCount),
      organizeCount,
      canvasCount,
      sessionsWithAtLeastThreeBranches,
      failedNodeCount,
      skippedCorruptSessionCount,
    });
  }
}

export function serializeAnonymousStatistics(
  value: AnonymousStatistics,
): string {
  const validated = AnonymousStatisticsSchema.parse(value);
  return `${JSON.stringify(validated, null, 2)}\n`;
}

function roundToTwoDecimalPlaces(value: number): number {
  return Math.round(value * 100) / 100;
}
