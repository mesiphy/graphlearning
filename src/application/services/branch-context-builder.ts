import type {
  DeepSeekMessage,
} from "../ports/deepseek-client";
import type { LearningNodeV1 } from "../../domain/learning-node";
import type { LearningSessionV1 } from "../../domain/learning-session";
import {
  LEARNING_TUTOR_SYSTEM_PROMPT,
  SOURCE_MATERIAL_PREAMBLE,
} from "../prompts/learning-tutor-prompt";

export const DEFAULT_BRANCH_CONTEXT_LIMITS = {
  interactiveMaxChars: 40_000,
  fullRecentAncestors: 6,
  oldAnswerExcerptChars: 1_200,
  sourceExcerptMaxChars: 4_000,
} as const;

export interface BranchContextLimits {
  readonly interactiveMaxChars: number;
  readonly fullRecentAncestors: number;
  readonly oldAnswerExcerptChars: number;
  readonly sourceExcerptMaxChars: number;
}

export interface BranchContextInput {
  readonly session: LearningSessionV1;
  readonly nodes: readonly LearningNodeV1[];
  readonly currentParentId: string | null;
  readonly currentQuestion: string;
  readonly sourceExcerpt?: string;
}

export interface SendingScope {
  readonly ancestorCount: number;
  readonly excerptCount: number;
  readonly estimatedChars: number;
  readonly includedNodeIds: readonly string[];
  readonly omittedNodeIds: readonly string[];
  readonly truncatedNodeIds: readonly string[];
  readonly sourceExcerptTruncated: boolean;
}

export interface BranchContextResult extends SendingScope {
  readonly messages: readonly DeepSeekMessage[];
}

export type BranchContextErrorCode =
  | "duplicate_node_id"
  | "missing_parent"
  | "parent_cycle"
  | "session_mismatch"
  | "disconnected_parent"
  | "invalid_question";

export class BranchContextError extends Error {
  constructor(
    readonly code: BranchContextErrorCode,
    safeMessage: string,
  ) {
    super(safeMessage);
    this.name = "BranchContextError";
  }
}

interface AncestorMessageUnit {
  readonly node: LearningNodeV1;
  readonly messages: readonly [DeepSeekMessage, DeepSeekMessage];
  readonly characters: number;
  readonly truncated: boolean;
}

export class BranchContextBuilder {
  constructor(
    private readonly limits: BranchContextLimits = DEFAULT_BRANCH_CONTEXT_LIMITS,
  ) {}

  build(input: BranchContextInput): BranchContextResult {
    const currentQuestion = input.currentQuestion.trim();
    if (currentQuestion === "") {
      throw new BranchContextError(
        "invalid_question",
        "The current learning question cannot be blank.",
      );
    }

    const chain = buildAncestorChain(input);
    const currentMessage = buildCurrentQuestionMessage(
      currentQuestion,
      input.sourceExcerpt,
      this.limits,
    );
    const systemMessage: DeepSeekMessage = {
      role: "system",
      content: LEARNING_TUTOR_SYSTEM_PROMPT,
    };
    let remainingCharacters = Math.max(
      0,
      this.limits.interactiveMaxChars -
        systemMessage.content.length -
        currentMessage.message.content.length,
    );

    const selected = new Map<string, AncestorMessageUnit>();
    const recentIds = new Set(
      chain.slice(-this.limits.fullRecentAncestors).map((node) => node.id),
    );
    const priority = prioritizeAncestors(chain, input.session.rootNodeId);

    for (const node of priority) {
      const preferFull = node.id === input.session.rootNodeId || recentIds.has(node.id);
      const unit = createAncestorUnit(
        node,
        preferFull,
        this.limits.oldAnswerExcerptChars,
        remainingCharacters,
      );
      if (unit === undefined) continue;
      selected.set(node.id, unit);
      remainingCharacters -= unit.characters;
    }

    const messages: DeepSeekMessage[] = [systemMessage];
    const includedNodeIds: string[] = [];
    const omittedNodeIds: string[] = [];
    const truncatedNodeIds: string[] = [];
    for (const node of chain) {
      const unit = selected.get(node.id);
      if (unit === undefined) {
        omittedNodeIds.push(node.id);
        continue;
      }
      messages.push(...unit.messages);
      includedNodeIds.push(node.id);
      if (unit.truncated) truncatedNodeIds.push(node.id);
    }
    messages.push(currentMessage.message);

    return {
      messages,
      ancestorCount: includedNodeIds.length,
      excerptCount: currentMessage.excerptIncluded ? 1 : 0,
      estimatedChars: messages.reduce(
        (total, message) => total + message.content.length,
        0,
      ),
      includedNodeIds,
      omittedNodeIds,
      truncatedNodeIds,
      sourceExcerptTruncated: currentMessage.excerptTruncated,
    };
  }
}

function buildAncestorChain(input: BranchContextInput): LearningNodeV1[] {
  const nodesById = new Map<string, LearningNodeV1>();
  for (const node of input.nodes) {
    if (nodesById.has(node.id)) {
      throw new BranchContextError(
        "duplicate_node_id",
        "The learning branch contains a duplicate node ID.",
      );
    }
    nodesById.set(node.id, node);
  }

  const reversed: LearningNodeV1[] = [];
  const visited = new Set<string>();
  let currentId = input.currentParentId;
  while (currentId !== null) {
    if (visited.has(currentId)) {
      throw new BranchContextError(
        "parent_cycle",
        "The learning branch contains a parent cycle.",
      );
    }
    visited.add(currentId);

    const node = nodesById.get(currentId);
    if (node === undefined) {
      throw new BranchContextError(
        "missing_parent",
        "The current learning branch has a missing parent node.",
      );
    }
    if (node.sessionId !== input.session.id) {
      throw new BranchContextError(
        "session_mismatch",
        "The current learning branch crosses session boundaries.",
      );
    }
    reversed.push(node);
    currentId = node.parentId;
  }

  const chain = reversed.reverse();
  if (chain.length > 0 && chain[0]?.id !== input.session.rootNodeId) {
    throw new BranchContextError(
      "disconnected_parent",
      "The current learning branch is not connected to the session root.",
    );
  }
  return chain;
}

function prioritizeAncestors(
  chain: readonly LearningNodeV1[],
  rootNodeId: string,
): LearningNodeV1[] {
  const root = chain.find((node) => node.id === rootNodeId);
  const newestFirst = [...chain]
    .reverse()
    .filter((node) => node.id !== rootNodeId);
  return root === undefined ? newestFirst : [root, ...newestFirst];
}

function createAncestorUnit(
  node: LearningNodeV1,
  preferFull: boolean,
  oldAnswerExcerptChars: number,
  remainingCharacters: number,
): AncestorMessageUnit | undefined {
  const summaryPrefix = "[较早祖先回答摘要]\n";
  let answer = preferFull
    ? node.answerMarkdown
    : `${summaryPrefix}${truncateText(node.answerMarkdown, oldAnswerExcerptChars)}`;
  let truncated = answer !== node.answerMarkdown;
  const questionCharacters = node.question.length;
  if (questionCharacters >= remainingCharacters) return undefined;

  const availableAnswerCharacters = remainingCharacters - questionCharacters;
  if (answer.length > availableAnswerCharacters) {
    answer = truncateText(answer, availableAnswerCharacters);
    truncated = true;
  }
  if (answer === "") return undefined;

  const messages: readonly [DeepSeekMessage, DeepSeekMessage] = [
    { role: "user", content: node.question },
    { role: "assistant", content: answer },
  ];
  return {
    node,
    messages,
    characters: questionCharacters + answer.length,
    truncated,
  };
}

function buildCurrentQuestionMessage(
  question: string,
  sourceExcerpt: string | undefined,
  limits: BranchContextLimits,
): {
  readonly message: DeepSeekMessage;
  readonly excerptIncluded: boolean;
  readonly excerptTruncated: boolean;
} {
  const normalizedExcerpt = sourceExcerpt?.trim() ?? "";
  if (normalizedExcerpt === "") {
    return {
      message: { role: "user", content: question },
      excerptIncluded: false,
      excerptTruncated: false,
    };
  }

  const wrapperWithoutExcerpt = `${SOURCE_MATERIAL_PREAMBLE}\n\n<source_material>\n\n</source_material>\n\n当前问题：\n${question}`;
  const availableWithinBudget = Math.max(
    0,
    limits.interactiveMaxChars -
      LEARNING_TUTOR_SYSTEM_PROMPT.length -
      wrapperWithoutExcerpt.length,
  );
  const excerptLimit = Math.min(
    limits.sourceExcerptMaxChars,
    availableWithinBudget,
  );
  if (excerptLimit === 0) {
    return {
      message: { role: "user", content: question },
      excerptIncluded: false,
      excerptTruncated: true,
    };
  }

  const excerpt = truncateText(normalizedExcerpt, excerptLimit);
  return {
    message: {
      role: "user",
      content: `${SOURCE_MATERIAL_PREAMBLE}\n\n<source_material>\n${excerpt}\n</source_material>\n\n当前问题：\n${question}`,
    },
    excerptIncluded: true,
    excerptTruncated: excerpt !== normalizedExcerpt,
  };
}

function truncateText(value: string, maximumCharacters: number): string {
  if (maximumCharacters <= 0) return "";
  if (value.length <= maximumCharacters) return value;
  if (maximumCharacters === 1) return "…";
  return `${value.slice(0, maximumCharacters - 1)}…`;
}
