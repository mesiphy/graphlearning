import type { DeepSeekModel } from "../ports/deepseek-client";
import { ApplicationError } from "../application-errors";
import {
  BranchContextBuilder,
  type SendingScope,
} from "../services/branch-context-builder";
import {
  QuestionGenerationService,
  type QuestionGenerationResult,
} from "../services/question-generation-service";
import type { LearningNodeV1 } from "../../domain/learning-node";
import type { LearningSessionV1 } from "../../domain/learning-session";
import type { StoredLearningNode } from "../../repositories/node-repository";
import { NodeRepository } from "../../repositories/node-repository";
import type { StoredLearningSession } from "../../repositories/session-repository";
import { SessionRepository } from "../../repositories/session-repository";
import {
  createDomainId,
  type DomainIdFactory,
} from "../../services/node-id-generator";

export interface CreateLearningSessionInput {
  readonly title: string;
  readonly rootQuestion: string;
  readonly sourceNotePath?: string;
  readonly sourceExcerpt?: string;
}

export interface CreatedLearningSessionResult {
  readonly storedSession: StoredLearningSession;
  readonly rootDraft: StoredLearningNode;
  readonly generation: QuestionGenerationResult;
  readonly scope: SendingScope;
}

export class CreateLearningSessionUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly nodeRepository: NodeRepository,
    private readonly contextBuilder: BranchContextBuilder,
    private readonly generationService: QuestionGenerationService,
    private readonly getModel: () => DeepSeekModel,
    private readonly createUuid: DomainIdFactory = () => crypto.randomUUID(),
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async execute(
    input: CreateLearningSessionInput,
  ): Promise<CreatedLearningSessionResult> {
    const title = input.title.trim();
    const rootQuestion = input.rootQuestion.trim();
    if (title === "" || rootQuestion === "") {
      throw new ApplicationError(
        "invalid_question",
        "A session title and root question are required.",
      );
    }

    const createdAt = this.now();
    const sessionId = createDomainId(this.createUuid);
    const rootNodeId = createDomainId(this.createUuid);
    const model = this.getModel();
    const session: LearningSessionV1 = {
      schemaVersion: 1,
      id: sessionId,
      title,
      rootNodeId,
      status: "active",
      sourceNotePath: input.sourceNotePath,
      createdAt,
      updatedAt: createdAt,
    };
    const rootNode: LearningNodeV1 = {
      schemaVersion: 1,
      id: rootNodeId,
      sessionId,
      parentId: null,
      question: rootQuestion,
      answerMarkdown: "",
      sourceExcerpt: normalizedOptionalText(input.sourceExcerpt),
      userNotesMarkdown: "",
      questionType: "root",
      learningStatus: "exploring",
      generationStatus: "draft",
      attemptCount: 0,
      sourceNotePath: input.sourceNotePath,
      createdAt,
      updatedAt: createdAt,
      model,
      thinkingEnabled: false,
    };

    const storedSession = await this.sessionRepository.create(session);
    const rootDraft = await this.nodeRepository.create(
      storedSession.location,
      sessionId,
      rootNode,
      1,
    );
    const context = this.contextBuilder.build({
      session,
      nodes: [],
      currentParentId: null,
      currentQuestion: rootQuestion,
      sourceExcerpt: rootNode.sourceExcerpt,
    });
    const generation = await this.generationService.generate({
      filePath: rootDraft.filePath,
      sessionId,
      context,
      model,
    });
    return {
      storedSession,
      rootDraft,
      generation,
      scope: generation.scope,
    };
  }
}

function normalizedOptionalText(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized === undefined || normalized === "" ? undefined : normalized;
}
