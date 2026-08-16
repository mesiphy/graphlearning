import type {
  DeepSeekChatInput,
  DeepSeekChatResult,
  DeepSeekClient,
  DeepSeekModel,
} from "../ports/deepseek-client";
import {
  buildOrganizerRepairPrompt,
  buildOrganizerUserPrompt,
  ORGANIZER_REQUEST_MAX_CHARACTERS,
  ORGANIZER_SYSTEM_PROMPT,
} from "../prompts/learning-organizer-prompt";
import {
  LearningMapValidationError,
  parseLearningMapDraft,
  type LearningMapDraft,
  type LearningMapValidationIssueCode,
} from "../../domain/learning-map-draft";
import { DeepSeekError } from "../../infrastructure/deepseek/deepseek-errors";

export const ORGANIZER_MAX_TOKENS = 32_768;

export type OrganizerOutputIssueCode =
  | LearningMapValidationIssueCode
  | "invalid_json"
  | "empty_response"
  | "truncated_response"
  | "unexpected_finish_reason";

export interface OrganizerAttemptFailure {
  readonly outcome: "invalid";
  readonly attempt: number;
  readonly issueCodes: readonly OrganizerOutputIssueCode[];
  readonly rawContent?: string;
}

export interface OrganizerReadyResult {
  readonly outcome: "ready";
  readonly draft: LearningMapDraft;
  readonly response: DeepSeekChatResult;
  readonly attemptCount: number;
}

export interface OrganizerInvalidResult {
  readonly outcome: "invalid";
  readonly attempts: readonly OrganizerAttemptFailure[];
}

export type LearningOrganizerResult =
  | OrganizerReadyResult
  | OrganizerInvalidResult;

interface ValidatedAttempt {
  readonly outcome: "ready";
  readonly draft: LearningMapDraft;
  readonly response: DeepSeekChatResult;
}

export class LearningOrganizerService {
  constructor(private readonly deepSeekClient: DeepSeekClient) {}

  async organize(
    compactInput: string,
    allowedNodeIds: ReadonlySet<string>,
    model: DeepSeekModel,
  ): Promise<LearningOrganizerResult> {
    const firstAttempt = await this.requestAndValidate(
      buildOrganizerUserPrompt(compactInput),
      allowedNodeIds,
      model,
      1,
    );
    if (firstAttempt.outcome === "ready") {
      return {
        outcome: "ready",
        draft: firstAttempt.draft,
        response: firstAttempt.response,
        attemptCount: 1,
      };
    }

    const secondAttempt = await this.requestAndValidate(
      buildOrganizerRepairPrompt(compactInput, firstAttempt.issueCodes),
      allowedNodeIds,
      model,
      2,
    );
    if (secondAttempt.outcome === "ready") {
      return {
        outcome: "ready",
        draft: secondAttempt.draft,
        response: secondAttempt.response,
        attemptCount: 2,
      };
    }

    return {
      outcome: "invalid",
      attempts: [firstAttempt, secondAttempt],
    };
  }

  private async requestAndValidate(
    userPrompt: string,
    allowedNodeIds: ReadonlySet<string>,
    model: DeepSeekModel,
    attempt: number,
  ): Promise<ValidatedAttempt | OrganizerAttemptFailure> {
    const input = createOrganizerChatInput(model, userPrompt);
    assertRequestBudget(input);

    let response: DeepSeekChatResult;
    try {
      response = await this.deepSeekClient.chat(input);
    } catch (error) {
      if (error instanceof DeepSeekError && error.code === "empty_response") {
        return {
          outcome: "invalid",
          attempt,
          issueCodes: ["empty_response"],
        };
      }
      throw error;
    }

    const issueCodes: OrganizerOutputIssueCode[] = [];
    if (response.finishReason === "length") {
      issueCodes.push("truncated_response");
    } else if (response.finishReason !== "stop") {
      issueCodes.push("unexpected_finish_reason");
    }
    if (response.content.trim() === "") issueCodes.push("empty_response");
    if (issueCodes.length > 0) {
      return {
        outcome: "invalid",
        attempt,
        issueCodes,
        rawContent: response.content,
      };
    }

    let candidate: unknown;
    try {
      candidate = JSON.parse(response.content.replace(/^\uFEFF/u, "")) as unknown;
    } catch {
      return {
        outcome: "invalid",
        attempt,
        issueCodes: ["invalid_json"],
        rawContent: response.content,
      };
    }

    try {
      return {
        outcome: "ready",
        draft: parseLearningMapDraft(candidate, allowedNodeIds),
        response,
      };
    } catch (error) {
      if (!(error instanceof LearningMapValidationError)) throw error;
      return {
        outcome: "invalid",
        attempt,
        issueCodes: uniqueIssueCodes(error),
        rawContent: response.content,
      };
    }
  }
}

function createOrganizerChatInput(
  model: DeepSeekModel,
  userPrompt: string,
): DeepSeekChatInput {
  return {
    model,
    messages: [
      { role: "system", content: ORGANIZER_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    thinkingMode: "enabled",
    reasoningEffort: "high",
    maxTokens: ORGANIZER_MAX_TOKENS,
    responseFormat: "json_object",
  };
}

function assertRequestBudget(input: DeepSeekChatInput): void {
  const characters = input.messages.reduce(
    (total, message) => total + message.content.length,
    0,
  );
  if (characters > ORGANIZER_REQUEST_MAX_CHARACTERS) {
    throw new Error("Organizer request exceeds the local character budget.");
  }
}

function uniqueIssueCodes(
  error: LearningMapValidationError,
): LearningMapValidationIssueCode[] {
  return [...new Set(error.issues.map((issue) => issue.code))];
}
