import { recoverInterruptedNodeGeneration } from "../../domain/node-generation-state";
import type { NodeRepository } from "../../repositories/node-repository";
import type { SessionRepository } from "../../repositories/session-repository";
import { SessionMutex } from "./session-mutex";

export interface InterruptedGenerationRecoveryResult {
  readonly recoveredCount: number;
  readonly skippedReadOnlyCount: number;
}

/**
 * Recovers only one explicitly selected learning session. It never scans the
 * Vault and never touches a request owned by the current plugin process.
 */
export class InterruptedGenerationRecoveryService {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly nodeRepository: NodeRepository,
    private readonly sessionMutex: SessionMutex,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async recover(
    folderPath: string,
  ): Promise<InterruptedGenerationRecoveryResult> {
    const storedSession = await this.sessionRepository.load(folderPath);
    if (this.sessionMutex.isLocked(storedSession.session.id)) {
      return { recoveredCount: 0, skippedReadOnlyCount: 0 };
    }

    return this.sessionMutex.runExclusive(
      storedSession.session.id,
      async () => {
        const records = await this.nodeRepository.loadAll(
          storedSession.location,
          storedSession.session.id,
        );
        const interrupted = records.filter(
          (record) => record.node.generationStatus === "generating",
        );
        let recoveredCount = 0;
        let skippedReadOnlyCount = 0;

        for (const record of interrupted) {
          if (!record.writable) {
            skippedReadOnlyCount += 1;
            continue;
          }
          const interruptedRequestId = record.node.requestId;
          await this.nodeRepository.update(
            record.filePath,
            storedSession.session.id,
            (current) => {
              if (
                current.generationStatus !== "generating" ||
                current.requestId !== interruptedRequestId
              ) {
                return current;
              }
              recoveredCount += 1;
              return recoverInterruptedNodeGeneration(current, this.now());
            },
          );
        }

        return { recoveredCount, skippedReadOnlyCount };
      },
    );
  }
}
