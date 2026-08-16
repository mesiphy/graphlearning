import type {
  DeepSeekClient,
  DeepSeekModel,
} from "../ports/deepseek-client";
import { ApplicationError } from "../application-errors";
import type { BranchContextResult, SendingScope } from "./branch-context-builder";
import {
  completeNodeGeneration,
  failNodeGeneration,
  startNodeGeneration,
} from "../../domain/node-generation-state";
import type {
  LearningNodeV1,
  NodeGenerationErrorCode,
} from "../../domain/learning-node";
import { DeepSeekError } from "../../infrastructure/deepseek/deepseek-errors";
import type {
  NodeRepository,
  StoredLearningNode,
} from "../../repositories/node-repository";
import {
  createDomainId,
  type DomainIdFactory,
} from "../../services/node-id-generator";

export interface QuestionGenerationInput {
  readonly filePath: string;
  readonly sessionId: string;
  readonly context: BranchContextResult;
  readonly model: DeepSeekModel;
}

interface BaseQuestionGenerationResult {
  readonly record: StoredLearningNode;
  readonly requestId: string;
  readonly scope: SendingScope;
}

export type QuestionGenerationResult =
  | (BaseQuestionGenerationResult & { readonly outcome: "ready" })
  | (BaseQuestionGenerationResult & {
      readonly outcome: "failed";
      readonly errorCode: NodeGenerationErrorCode;
    });

export class QuestionGenerationService {
  constructor(
    private readonly nodeRepository: NodeRepository,
    private readonly deepSeekClient: DeepSeekClient,
    private readonly createUuid: DomainIdFactory = () => crypto.randomUUID(),
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async generate(input: QuestionGenerationInput): Promise<QuestionGenerationResult> {
    const requestId = createDomainId(this.createUuid);
    await this.nodeRepository.update(
      input.filePath,
      input.sessionId,
      (current) =>
        startNodeGeneration(current, requestId, this.now(), input.model),
    );

    let result;
    try {
      result = await this.deepSeekClient.chat({
        model: input.model,
        messages: [...input.context.messages],
        thinkingMode: "disabled",
        maxTokens: 8_192,
        responseFormat: "text",
      });
    } catch (error) {
      const errorCode = toGenerationErrorCode(error);
      const record = await this.commitCurrentRequest(
        input.filePath,
        input.sessionId,
        requestId,
        (current) =>
          failNodeGeneration(current, requestId, errorCode, this.now()),
      );
      return {
        outcome: "failed",
        record,
        requestId,
        scope: toSendingScope(input.context),
        errorCode,
      };
    }

    const record = await this.commitCurrentRequest(
      input.filePath,
      input.sessionId,
      requestId,
      (current) => completeNodeGeneration(current, requestId, result, this.now()),
    );
    return {
      outcome: "ready",
      record,
      requestId,
      scope: toSendingScope(input.context),
    };
  }

  private async commitCurrentRequest(
    filePath: string,
    sessionId: string,
    requestId: string,
    transition: (current: LearningNodeV1) => LearningNodeV1,
  ): Promise<StoredLearningNode> {
    return this.nodeRepository.update(filePath, sessionId, (current) => {
      if (
        current.generationStatus !== "generating" ||
        current.requestId !== requestId
      ) {
        throw new ApplicationError(
          "stale_response",
          "A stale model response was ignored.",
        );
      }
      return transition(current);
    });
  }
}

function toGenerationErrorCode(error: unknown): NodeGenerationErrorCode {
  return error instanceof DeepSeekError ? error.code : "unknown";
}

function toSendingScope(context: BranchContextResult): SendingScope {
  return {
    ancestorCount: context.ancestorCount,
    excerptCount: context.excerptCount,
    estimatedChars: context.estimatedChars,
    includedNodeIds: context.includedNodeIds,
    omittedNodeIds: context.omittedNodeIds,
    truncatedNodeIds: context.truncatedNodeIds,
    sourceExcerptTruncated: context.sourceExcerptTruncated,
  };
}
