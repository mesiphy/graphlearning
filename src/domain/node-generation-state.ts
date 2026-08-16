import type { DeepSeekChatResult } from "../application/ports/deepseek-client";
import { LearningNodeV1Schema, type LearningNodeV1 } from "./learning-node";

export type NodeGenerationTransitionErrorCode =
  | "invalid_transition"
  | "stale_request";

export class NodeGenerationTransitionError extends Error {
  constructor(
    readonly code: NodeGenerationTransitionErrorCode,
    safeMessage: string,
  ) {
    super(safeMessage);
    this.name = "NodeGenerationTransitionError";
  }
}

export function startNodeGeneration(
  node: LearningNodeV1,
  requestId: string,
  updatedAt: string,
  model: string,
): LearningNodeV1 {
  if (node.generationStatus !== "draft" && node.generationStatus !== "failed") {
    throw new NodeGenerationTransitionError(
      "invalid_transition",
      "Only draft or failed nodes can start generation.",
    );
  }

  return parseTransition({
    ...node,
    answerMarkdown: node.generationStatus === "draft" ? node.answerMarkdown : "",
    generationStatus: "generating",
    requestId,
    lastError: undefined,
    attemptCount: node.attemptCount + 1,
    updatedAt,
    model,
    thinkingEnabled: false,
    usage: undefined,
  });
}

export function completeNodeGeneration(
  node: LearningNodeV1,
  requestId: string,
  result: DeepSeekChatResult,
  updatedAt: string,
): LearningNodeV1 {
  assertCurrentRequest(node, requestId);
  return parseTransition({
    ...node,
    answerMarkdown: result.content,
    generationStatus: "ready",
    lastError: undefined,
    updatedAt,
    model: result.model,
    thinkingEnabled: false,
    usage: {
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      cacheHitTokens: result.usage.promptCacheHitTokens,
      cacheMissTokens: result.usage.promptCacheMissTokens,
      reasoningTokens: result.usage.reasoningTokens,
    },
  });
}

export function failNodeGeneration(
  node: LearningNodeV1,
  requestId: string,
  errorCode: LearningNodeV1["lastError"],
  updatedAt: string,
): LearningNodeV1 {
  assertCurrentRequest(node, requestId);
  if (errorCode === undefined) {
    throw new NodeGenerationTransitionError(
      "invalid_transition",
      "Failed generation requires an error code.",
    );
  }
  return parseTransition({
    ...node,
    answerMarkdown: "",
    generationStatus: "failed",
    lastError: errorCode,
    updatedAt,
    usage: undefined,
  });
}

/**
 * Converts a request left in-flight by a previous plugin process into a
 * retryable failure without discarding any Markdown the user may have edited.
 */
export function recoverInterruptedNodeGeneration(
  node: LearningNodeV1,
  updatedAt: string,
): LearningNodeV1 {
  if (node.generationStatus !== "generating") {
    throw new NodeGenerationTransitionError(
      "invalid_transition",
      "Only an interrupted generating node can be recovered.",
    );
  }
  return parseTransition({
    ...node,
    generationStatus: "failed",
    lastError: "unknown",
    updatedAt,
    usage: undefined,
  });
}

function assertCurrentRequest(node: LearningNodeV1, requestId: string): void {
  if (node.generationStatus !== "generating") {
    throw new NodeGenerationTransitionError(
      "invalid_transition",
      "Only a generating node can accept a model result.",
    );
  }
  if (node.requestId !== requestId) {
    throw new NodeGenerationTransitionError(
      "stale_request",
      "The model result belongs to a stale request.",
    );
  }
}

function parseTransition(candidate: unknown): LearningNodeV1 {
  const result = LearningNodeV1Schema.safeParse(candidate);
  if (!result.success) {
    throw new NodeGenerationTransitionError(
      "invalid_transition",
      "The requested node generation transition is invalid.",
    );
  }
  return result.data;
}
