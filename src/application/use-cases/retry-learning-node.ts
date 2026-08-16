import type { DeepSeekModel } from "../ports/deepseek-client";
import { ApplicationError } from "../application-errors";
import { BranchContextBuilder } from "../services/branch-context-builder";
import {
  QuestionGenerationService,
  type QuestionGenerationResult,
} from "../services/question-generation-service";
import { SessionMutex } from "../services/session-mutex";
import { loadLearningSessionTree } from "../services/load-learning-session-tree";
import { NodeRepository } from "../../repositories/node-repository";
import { SessionRepository } from "../../repositories/session-repository";

export interface RetryLearningNodeInput {
  readonly folderPath: string;
  readonly nodeId: string;
}

export class RetryLearningNodeUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly nodeRepository: NodeRepository,
    private readonly contextBuilder: BranchContextBuilder,
    private readonly generationService: QuestionGenerationService,
    private readonly sessionMutex: SessionMutex,
    private readonly getModel: () => DeepSeekModel,
  ) {}

  async execute(input: RetryLearningNodeInput): Promise<QuestionGenerationResult> {
    const storedSession = await this.sessionRepository.load(input.folderPath);
    return this.sessionMutex.runExclusive(storedSession.session.id, async () => {
      const loaded = await loadLearningSessionTree(
        this.sessionRepository,
        this.nodeRepository,
        input.folderPath,
      );
      const record = loaded.nodeFiles.find(
        (candidate) => candidate.node.id === input.nodeId,
      );
      if (record === undefined) {
        throw new ApplicationError(
          "node_not_found",
          "The learning node to retry does not exist.",
        );
      }
      if (record.node.generationStatus !== "failed") {
        throw new ApplicationError(
          "node_not_retryable",
          "Only failed learning nodes can be retried.",
        );
      }

      const context = this.contextBuilder.build({
        session: loaded.tree.session,
        nodes: loaded.tree.preorder,
        currentParentId: record.node.parentId,
        currentQuestion: record.node.question,
        sourceExcerpt: record.node.sourceExcerpt,
      });
      return this.generationService.generate({
        filePath: record.filePath,
        sessionId: loaded.tree.session.id,
        context,
        model: this.getModel(),
      });
    });
  }
}
