import { ApplicationError } from "../application-errors";
import { loadLearningSessionTree } from "../services/load-learning-session-tree";
import type {
  LearningStatus,
  QuestionType,
} from "../../domain/learning-node";
import type { StoredLearningNode } from "../../repositories/node-repository";
import { NodeRepository } from "../../repositories/node-repository";
import { SessionRepository } from "../../repositories/session-repository";

export interface UpdateNodeClassificationInput {
  readonly folderPath: string;
  readonly nodeId: string;
  readonly questionType?: QuestionType;
  readonly learningStatus?: LearningStatus;
}

export class UpdateNodeClassificationUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly nodeRepository: NodeRepository,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async execute(
    input: UpdateNodeClassificationInput,
  ): Promise<StoredLearningNode> {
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
        "The learning node to update does not exist.",
      );
    }
    const requestedQuestionType = input.questionType ?? record.node.questionType;
    if (
      (record.node.parentId === null && requestedQuestionType !== "root") ||
      (record.node.parentId !== null && requestedQuestionType === "root")
    ) {
      throw new ApplicationError(
        "invalid_parent",
        "Root question type must match the node parent relationship.",
      );
    }

    return this.nodeRepository.update(
      record.filePath,
      loaded.tree.session.id,
      (current) => ({
        ...current,
        questionType: requestedQuestionType,
        learningStatus: input.learningStatus ?? current.learningStatus,
        updatedAt: this.now(),
      }),
    );
  }
}
