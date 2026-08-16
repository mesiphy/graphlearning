import type { DeepSeekModel } from "../ports/deepseek-client";
import { ApplicationError } from "../application-errors";
import {
  BranchContextBuilder,
  type BranchContextResult,
} from "../services/branch-context-builder";
import {
  QuestionGenerationService,
  type QuestionGenerationResult,
} from "../services/question-generation-service";
import { SessionMutex } from "../services/session-mutex";
import { loadLearningSessionTree } from "../services/load-learning-session-tree";
import type { LearningNodeV1, QuestionType } from "../../domain/learning-node";
import type { LearningSessionV1 } from "../../domain/learning-session";
import type { StoredLearningNode } from "../../repositories/node-repository";
import { NodeRepository } from "../../repositories/node-repository";
import type { LearningSessionLocation } from "../../repositories/session-repository";
import { SessionRepository } from "../../repositories/session-repository";
import {
  createDomainId,
  type DomainIdFactory,
} from "../../services/node-id-generator";

export const MAX_NODES_PER_SESSION = 50;

export interface AskLearningQuestionInput {
  readonly folderPath: string;
  readonly parentNodeId: string;
  readonly question: string;
  readonly questionType?: Exclude<QuestionType, "root">;
  readonly sourceExcerpt?: string;
  readonly sourceNotePath?: string;
}

export interface AskLearningQuestionPreview {
  readonly session: LearningSessionV1;
  readonly location: LearningSessionLocation;
  readonly context: BranchContextResult;
}

export interface AskedLearningQuestionResult {
  readonly draft: StoredLearningNode;
  readonly generation: QuestionGenerationResult;
}

export class AskLearningQuestionUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly nodeRepository: NodeRepository,
    private readonly contextBuilder: BranchContextBuilder,
    private readonly generationService: QuestionGenerationService,
    private readonly sessionMutex: SessionMutex,
    private readonly getModel: () => DeepSeekModel,
    private readonly createUuid: DomainIdFactory = () => crypto.randomUUID(),
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async preview(
    input: AskLearningQuestionInput,
  ): Promise<AskLearningQuestionPreview> {
    const question = requireQuestion(input.question);
    const loaded = await loadLearningSessionTree(
      this.sessionRepository,
      this.nodeRepository,
      input.folderPath,
    );
    if (!loaded.tree.nodesById.has(input.parentNodeId)) {
      throw new ApplicationError(
        "invalid_parent",
        "The selected parent node does not exist in this session.",
      );
    }
    const context = this.contextBuilder.build({
      session: loaded.tree.session,
      nodes: loaded.tree.preorder,
      currentParentId: input.parentNodeId,
      currentQuestion: question,
      sourceExcerpt: normalizedOptionalText(input.sourceExcerpt),
    });
    return { session: loaded.tree.session, location: loaded.location, context };
  }

  async execute(
    input: AskLearningQuestionInput,
  ): Promise<AskedLearningQuestionResult> {
    const storedSession = await this.sessionRepository.load(input.folderPath);
    return this.sessionMutex.runExclusive(storedSession.session.id, async () => {
      const question = requireQuestion(input.question);
      const loaded = await loadLearningSessionTree(
        this.sessionRepository,
        this.nodeRepository,
        input.folderPath,
      );
      if (loaded.nodeFiles.length >= MAX_NODES_PER_SESSION) {
        throw new ApplicationError(
          "session_node_limit_reached",
          "The learning session has reached its node limit.",
        );
      }
      if (!loaded.tree.nodesById.has(input.parentNodeId)) {
        throw new ApplicationError(
          "invalid_parent",
          "The selected parent node does not exist in this session.",
        );
      }

      const sourceExcerpt = normalizedOptionalText(input.sourceExcerpt);
      const context = this.contextBuilder.build({
        session: loaded.tree.session,
        nodes: loaded.tree.preorder,
        currentParentId: input.parentNodeId,
        currentQuestion: question,
        sourceExcerpt,
      });
      const createdAt = this.now();
      const model = this.getModel();
      const node: LearningNodeV1 = {
        schemaVersion: 1,
        id: createDomainId(this.createUuid),
        sessionId: loaded.tree.session.id,
        parentId: input.parentNodeId,
        question,
        answerMarkdown: "",
        sourceExcerpt,
        userNotesMarkdown: "",
        questionType: input.questionType ?? "deepening",
        learningStatus: "exploring",
        generationStatus: "draft",
        attemptCount: 0,
        sourceNotePath: input.sourceNotePath,
        createdAt,
        updatedAt: createdAt,
        model,
        thinkingEnabled: false,
      };
      const draft = await this.nodeRepository.create(
        loaded.location,
        loaded.tree.session.id,
        node,
        loaded.nodeFiles.length + 1,
      );
      const generation = await this.generationService.generate({
        filePath: draft.filePath,
        sessionId: loaded.tree.session.id,
        context,
        model,
      });
      return { draft, generation };
    });
  }
}

function requireQuestion(value: string): string {
  const question = value.trim();
  if (question === "") {
    throw new ApplicationError(
      "invalid_question",
      "The learning question cannot be blank.",
    );
  }
  return question;
}

function normalizedOptionalText(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized === undefined || normalized === "" ? undefined : normalized;
}
