import { loadLearningSessionTree } from "../services/load-learning-session-tree";
import { SessionMutex } from "../services/session-mutex";
import { CanvasWriter } from "../../infrastructure/canvas/canvas-writer";
import { CanvasOutputRepository } from "../../repositories/canvas-output-repository";
import type { StoredLearningSession } from "../../repositories/session-repository";
import { NodeRepository } from "../../repositories/node-repository";
import { SessionRepository } from "../../repositories/session-repository";

export interface GenerateLearningCanvasInput {
  readonly folderPath: string;
}

export interface GenerateLearningCanvasResult {
  readonly canvasPath: string;
  readonly learningNodeCount: number;
  readonly canvasNodeCount: number;
  readonly edgeCount: number;
  readonly includesSummary: boolean;
  readonly storedSession: StoredLearningSession;
}

export class GenerateLearningCanvasUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly nodeRepository: NodeRepository,
    private readonly outputRepository: CanvasOutputRepository,
    private readonly canvasWriter: CanvasWriter,
    private readonly sessionMutex: SessionMutex,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async execute(
    input: GenerateLearningCanvasInput,
  ): Promise<GenerateLearningCanvasResult> {
    const stored = await this.sessionRepository.load(input.folderPath);
    return this.sessionMutex.runExclusive(stored.session.id, async () => {
      const loaded = await loadLearningSessionTree(
        this.sessionRepository,
        this.nodeRepository,
        input.folderPath,
      );
      const canvas = this.canvasWriter.build({
        tree: loaded.tree,
        nodeFiles: loaded.nodeFiles,
      });
      const generatedAt = this.now();
      const output = await this.outputRepository.createCanvas(
        loaded.location,
        generatedAt,
        canvas,
      );
      const storedSession = await this.sessionRepository.update(
        input.folderPath,
        (session) => ({
          ...session,
          latestCanvasPath: output.filePath,
          updatedAt: generatedAt,
        }),
      );
      return {
        canvasPath: output.filePath,
        learningNodeCount: loaded.tree.preorder.length,
        canvasNodeCount: output.canvas.nodes?.length ?? 0,
        edgeCount: output.canvas.edges?.length ?? 0,
        includesSummary: loaded.tree.session.latestSummaryPath !== undefined,
        storedSession,
      };
    });
  }
}
