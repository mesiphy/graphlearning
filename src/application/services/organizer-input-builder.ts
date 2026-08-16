import type { LearningNodeV1 } from "../../domain/learning-node";
import type { LearningSessionV1 } from "../../domain/learning-session";
import { organizerInputCharacterLimit } from "../prompts/learning-organizer-prompt";

export interface OrganizerInputNode {
  readonly position: number;
  readonly node_id: string;
  readonly parent_id: string | null;
  readonly question: string;
  readonly answer: string;
  readonly question_type: LearningNodeV1["questionType"];
  readonly learning_status: LearningNodeV1["learningStatus"];
  readonly generation_status: LearningNodeV1["generationStatus"];
  readonly question_truncated: boolean;
  readonly answer_truncated: boolean;
}

export interface CompactOrganizerInput {
  readonly session: {
    readonly session_id: string;
    readonly title: string;
  };
  readonly nodes: readonly OrganizerInputNode[];
}

export interface OrganizerInputResult {
  readonly data: CompactOrganizerInput;
  readonly json: string;
  readonly estimatedChars: number;
  readonly nodeCount: number;
  readonly truncatedNodeIds: readonly string[];
}

export class OrganizerInputError extends Error {
  constructor(
    readonly code: "empty_session" | "session_mismatch" | "budget_too_small",
    safeMessage: string,
  ) {
    super(safeMessage);
    this.name = "OrganizerInputError";
  }
}

interface MutableSourceNode {
  readonly position: number;
  readonly node: LearningNodeV1;
  readonly question: string;
  readonly answer: string;
}

export class OrganizerInputBuilder {
  constructor(
    private readonly maximumCharacters = organizerInputCharacterLimit(),
  ) {}

  build(
    session: LearningSessionV1,
    nodesInStableOrder: readonly LearningNodeV1[],
  ): OrganizerInputResult {
    if (nodesInStableOrder.length === 0) {
      throw new OrganizerInputError(
        "empty_session",
        "A learning session must contain at least one node before organizing.",
      );
    }

    const sourceNodes: MutableSourceNode[] = nodesInStableOrder.map(
      (node, index) => {
        if (node.sessionId !== session.id) {
          throw new OrganizerInputError(
            "session_mismatch",
            "Organizer input cannot cross learning session boundaries.",
          );
        }
        return {
          position: index + 1,
          node,
          question: normalizeText(node.question),
          answer: normalizeText(node.answerMarkdown),
        };
      },
    );

    let answerLimit = maximumLength(sourceNodes.map((item) => item.answer));
    let questionLimit = maximumLength(sourceNodes.map((item) => item.question));
    let candidate = createCandidate(session, sourceNodes, questionLimit, answerLimit);

    if (candidate.json.length > this.maximumCharacters) {
      answerLimit = findLargestLimit(
        answerLimit,
        (limit) =>
          createCandidate(session, sourceNodes, questionLimit, limit).json.length <=
          this.maximumCharacters,
      );
      candidate = createCandidate(
        session,
        sourceNodes,
        questionLimit,
        answerLimit,
      );
    }

    if (candidate.json.length > this.maximumCharacters) {
      questionLimit = findLargestLimit(
        questionLimit,
        (limit) =>
          createCandidate(session, sourceNodes, limit, answerLimit).json.length <=
          this.maximumCharacters,
        1,
      );
      candidate = createCandidate(
        session,
        sourceNodes,
        questionLimit,
        answerLimit,
      );
    }

    if (candidate.json.length > this.maximumCharacters) {
      throw new OrganizerInputError(
        "budget_too_small",
        "The organizer character budget is too small for the session metadata.",
      );
    }

    return {
      data: candidate.data,
      json: candidate.json,
      estimatedChars: candidate.json.length,
      nodeCount: candidate.data.nodes.length,
      truncatedNodeIds: candidate.data.nodes
        .filter((node) => node.question_truncated || node.answer_truncated)
        .map((node) => node.node_id),
    };
  }
}

function createCandidate(
  session: LearningSessionV1,
  sourceNodes: readonly MutableSourceNode[],
  questionLimit: number,
  answerLimit: number,
): { readonly data: CompactOrganizerInput; readonly json: string } {
  const data: CompactOrganizerInput = {
    session: {
      session_id: session.id,
      title: session.title,
    },
    nodes: sourceNodes.map(({ position, node, question, answer }) => {
      const truncatedQuestion = truncateText(question, questionLimit);
      const truncatedAnswer = truncateText(answer, answerLimit);
      return {
        position,
        node_id: node.id,
        parent_id: node.parentId,
        question: truncatedQuestion,
        answer: truncatedAnswer,
        question_type: node.questionType,
        learning_status: node.learningStatus,
        generation_status: node.generationStatus,
        question_truncated: truncatedQuestion !== question,
        answer_truncated: truncatedAnswer !== answer,
      };
    }),
  };
  return { data, json: JSON.stringify(data) };
}

function findLargestLimit(
  maximum: number,
  fits: (limit: number) => boolean,
  minimum = 0,
): number {
  let lower = minimum;
  let upper = Math.max(minimum, maximum);
  let best = minimum;
  while (lower <= upper) {
    const midpoint = Math.floor((lower + upper) / 2);
    if (fits(midpoint)) {
      best = midpoint;
      lower = midpoint + 1;
    } else {
      upper = midpoint - 1;
    }
  }
  return best;
}

function truncateText(value: string, maximumCharacters: number): string {
  if (maximumCharacters <= 0) return "";
  if (value.length <= maximumCharacters) return value;
  if (maximumCharacters === 1) return "…";
  return `${value.slice(0, maximumCharacters - 1)}…`;
}

function maximumLength(values: readonly string[]): number {
  return values.reduce((maximum, value) => Math.max(maximum, value.length), 0);
}

function normalizeText(value: string): string {
  return value.replace(/\r\n?/gu, "\n").trim();
}
