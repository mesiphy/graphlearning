import { z } from "zod";

import {
  DOMAIN_SCHEMA_VERSION,
  DomainUuidSchema,
  IsoDateTimeSchema,
  VaultPathSchema,
  isChronological,
} from "./domain-primitives";

export const QuestionTypeSchema = z.enum([
  "root",
  "prerequisite",
  "clarification",
  "deepening",
  "application",
  "challenge",
]);

export const LearningStatusSchema = z.enum([
  "todo",
  "exploring",
  "understood",
  "uncertain",
]);

export const GenerationStatusSchema = z.enum([
  "draft",
  "generating",
  "ready",
  "failed",
]);

export const NODE_GENERATION_ERROR_CODES = [
  "missing_api_key",
  "invalid_request",
  "invalid_api_key",
  "insufficient_balance",
  "rate_limited",
  "invalid_parameters",
  "server_unavailable",
  "empty_response",
  "invalid_json",
  "content_filtered",
  "network_error",
  "timeout",
  "unknown",
] as const;

export const NodeGenerationErrorCodeSchema = z.enum(NODE_GENERATION_ERROR_CODES);

export const NodeTokenUsageSchema = z
  .object({
    promptTokens: z.number().int().nonnegative(),
    completionTokens: z.number().int().nonnegative(),
    cacheHitTokens: z.number().int().nonnegative().optional(),
    cacheMissTokens: z.number().int().nonnegative().optional(),
    reasoningTokens: z.number().int().nonnegative().optional(),
  })
  .strict();

const nonBlankMarkdownSchema = (maximumLength: number) =>
  z
    .string()
    .max(maximumLength)
    .refine((value) => value.trim().length > 0, "Markdown content must not be blank");

export const LearningNodeV1Schema = z
  .object({
    schemaVersion: z.literal(DOMAIN_SCHEMA_VERSION),
    id: DomainUuidSchema,
    sessionId: DomainUuidSchema,
    parentId: DomainUuidSchema.nullable(),
    question: nonBlankMarkdownSchema(40_000),
    answerMarkdown: z.string().max(1_000_000),
    sourceExcerpt: nonBlankMarkdownSchema(120_000).optional(),
    userNotesMarkdown: z.string().max(500_000),
    questionType: QuestionTypeSchema,
    learningStatus: LearningStatusSchema,
    generationStatus: GenerationStatusSchema,
    requestId: DomainUuidSchema.optional(),
    lastError: NodeGenerationErrorCodeSchema.optional(),
    attemptCount: z.number().int().nonnegative(),
    sourceNotePath: VaultPathSchema.optional(),
    createdAt: IsoDateTimeSchema,
    updatedAt: IsoDateTimeSchema,
    model: z
      .string()
      .min(1)
      .max(128)
      .refine((value) => !/[\r\n]/u.test(value), "Model must be a single line"),
    thinkingEnabled: z.boolean(),
    usage: NodeTokenUsageSchema.optional(),
  })
  .strict()
  .superRefine((value, context) => {
    const isRoot = value.questionType === "root";
    if (isRoot !== (value.parentId === null)) {
      context.addIssue({
        code: "custom",
        message: "Only root questions may have a null parentId",
        path: ["parentId"],
      });
    }

    if (value.parentId === value.id) {
      context.addIssue({
        code: "custom",
        message: "A node cannot be its own parent",
        path: ["parentId"],
      });
    }

    if (!isChronological(value.createdAt, value.updatedAt)) {
      context.addIssue({
        code: "custom",
        message: "updatedAt must not be earlier than createdAt",
        path: ["updatedAt"],
      });
    }

    if (value.generationStatus === "generating") {
      if (value.requestId === undefined) {
        context.addIssue({
          code: "custom",
          message: "Generating nodes require requestId",
          path: ["requestId"],
        });
      }
      if (value.lastError !== undefined) {
        context.addIssue({
          code: "custom",
          message: "Generating nodes cannot have lastError",
          path: ["lastError"],
        });
      }
    }

    if (value.generationStatus === "failed") {
      if (value.requestId === undefined) {
        context.addIssue({
          code: "custom",
          message: "Failed nodes require requestId",
          path: ["requestId"],
        });
      }
      if (value.lastError === undefined) {
        context.addIssue({
          code: "custom",
          message: "Failed nodes require lastError",
          path: ["lastError"],
        });
      }
      if (value.attemptCount < 1) {
        context.addIssue({
          code: "custom",
          message: "Failed nodes require at least one attempt",
          path: ["attemptCount"],
        });
      }
    }

    if (value.generationStatus === "ready") {
      if (value.answerMarkdown.trim().length === 0) {
        context.addIssue({
          code: "custom",
          message: "Ready nodes require an answer",
          path: ["answerMarkdown"],
        });
      }
      if (value.lastError !== undefined) {
        context.addIssue({
          code: "custom",
          message: "Ready nodes cannot have lastError",
          path: ["lastError"],
        });
      }
    }

    if (
      (value.generationStatus === "draft" || value.generationStatus === "generating") &&
      value.lastError !== undefined
    ) {
      context.addIssue({
        code: "custom",
        message: "Draft and generating nodes cannot have lastError",
        path: ["lastError"],
      });
    }
  });

export type QuestionType = z.infer<typeof QuestionTypeSchema>;
export type LearningStatus = z.infer<typeof LearningStatusSchema>;
export type GenerationStatus = z.infer<typeof GenerationStatusSchema>;
export type NodeGenerationErrorCode = z.infer<
  typeof NodeGenerationErrorCodeSchema
>;
export type NodeTokenUsage = z.infer<typeof NodeTokenUsageSchema>;
export type LearningNodeV1 = z.infer<typeof LearningNodeV1Schema>;
