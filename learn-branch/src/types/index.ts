import { z } from 'zod';

// ============================================================================
// Session Types and Schemas
// ============================================================================

export const SessionStatusSchema = z.enum(['active', 'organized', 'archived']);
export type SessionStatus = z.infer<typeof SessionStatusSchema>;

export const LearningSessionSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string(),
  title: z.string(),
  rootNodeId: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  status: SessionStatusSchema,
  sourceNotePath: z.string().optional(),
  summaryPath: z.string().optional(),
  latestCanvasPath: z.string().optional(),
});

export type LearningSession = z.infer<typeof LearningSessionSchema>;

// ============================================================================
// Node Types and Schemas
// ============================================================================

export const QuestionTypeSchema = z.enum([
  'root',
  'prerequisite',
  'clarification',
  'deepening',
  'application',
  'challenge',
]);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const LearningStatusSchema = z.enum(['todo', 'exploring', 'understood', 'uncertain']);
export type LearningStatus = z.infer<typeof LearningStatusSchema>;

export const GenerationStatusSchema = z.enum(['draft', 'generating', 'ready', 'failed']);
export type GenerationStatus = z.infer<typeof GenerationStatusSchema>;

export const TokenUsageSchema = z.object({
  promptTokens: z.number(),
  completionTokens: z.number(),
  cacheHitTokens: z.number().optional(),
  cacheMissTokens: z.number().optional(),
  reasoningTokens: z.number().optional(),
});
export type TokenUsage = z.infer<typeof TokenUsageSchema>;

export const LearningNodeSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string(),
  sessionId: z.string(),
  parentId: z.string().nullable(),

  question: z.string(),
  questionDescription: z.string().optional(),
  answerMarkdown: z.string(),
  noteFileName: z.string().optional(),

  questionType: QuestionTypeSchema,
  learningStatus: LearningStatusSchema,
  generationStatus: GenerationStatusSchema,

  sourceNotePath: z.string().optional(),
  sourceExcerpt: z.string().optional(),

  createdAt: z.string(),
  updatedAt: z.string(),

  model: z.string(),
  thinkingEnabled: z.boolean(),

  requestId: z.string().optional(),
  lastError: z.string().optional(),
  attemptCount: z.number(),

  usage: TokenUsageSchema.optional(),
});

export type LearningNode = z.infer<typeof LearningNodeSchema>;

export const AnswerDraftSchema = z.object({
  nodeId: z.string(),
  requestId: z.string().nullable().optional(),
  answerMarkdown: z.string(),
  generatedAt: z.string(),
  nodeUpdatedAt: z.string(),
});
export type AnswerDraft = z.infer<typeof AnswerDraftSchema>;

export const DeleteNodeResponseSchema = z.object({
  deletedNodeIds: z.array(z.string()),
  trashPath: z.string(),
});
export type DeleteNodeResponse = z.infer<typeof DeleteNodeResponseSchema>;

export const ExportBranchResponseSchema = z.object({
  relativePath: z.string(),
  nodeCount: z.number(),
});
export type ExportBranchResponse = z.infer<typeof ExportBranchResponseSchema>;

export const CanvasExportResponseSchema = z.object({
  canvasPath: z.string(),
  learningNodeCount: z.number().int().nonnegative(),
  canvasNodeCount: z.number().int().nonnegative(),
  edgeCount: z.number().int().nonnegative(),
  includesSummary: z.boolean(),
  session: LearningSessionSchema,
});
export type CanvasExportResponse = z.infer<typeof CanvasExportResponseSchema>;

export const LegacyImportIssueSchema = z.object({
  severity: z.enum(['error', 'warning']),
  code: z.string(),
  message: z.string(),
  relativePath: z.string().optional(),
});
export type LegacyImportIssue = z.infer<typeof LegacyImportIssueSchema>;

export const LegacySessionPreviewSchema = z.object({
  sessionId: z.string(),
  title: z.string(),
  sourceFolder: z.string(),
  nodeCount: z.number().int().nonnegative(),
  outputCount: z.number().int().nonnegative(),
  status: z.enum(['ready', 'alreadyImported']),
});
export type LegacySessionPreview = z.infer<typeof LegacySessionPreviewSchema>;

export const LegacyImportPreviewSchema = z.object({
  sourceRoot: z.string(),
  fingerprint: z.string(),
  sessions: z.array(LegacySessionPreviewSchema),
  totalNodes: z.number().int().nonnegative(),
  readySessionCount: z.number().int().nonnegative(),
  alreadyImportedCount: z.number().int().nonnegative(),
  canImport: z.boolean(),
  issues: z.array(LegacyImportIssueSchema),
});
export type LegacyImportPreview = z.infer<typeof LegacyImportPreviewSchema>;

export const LegacyImportResponseSchema = z.object({
  importedSessionIds: z.array(z.string()),
  skippedSessionIds: z.array(z.string()),
  importedNodeCount: z.number().int().nonnegative(),
  backupPath: z.string().optional(),
});
export type LegacyImportResponse = z.infer<typeof LegacyImportResponseSchema>;

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Validate a learning session object
 */
export function validateSession(data: unknown): LearningSession {
  return LearningSessionSchema.parse(data);
}

/**
 * Validate a learning node object
 */
export function validateNode(data: unknown): LearningNode {
  return LearningNodeSchema.parse(data);
}

/**
 * Check if a node is a root node
 */
export function isRootNode(node: LearningNode): boolean {
  return node.parentId === null;
}

/**
 * Check if a session is active
 */
export function isActiveSession(session: LearningSession): boolean {
  return session.status === 'active';
}

// ============================================================================
// AI API Types (P3-04, P3-05)
// ============================================================================

/**
 * Request to create a new branch (child node)
 */
export const CreateBranchRequestSchema = z.object({
  parentNodeId: z.string(),
  question: z.string().trim().min(1).max(60),
  questionDescription: z.string().trim().min(1),
  questionType: QuestionTypeSchema,
  model: z.string(),
  requestId: z.string(),
  temperature: z.number().optional(),
  thinkingEnabled: z.boolean().default(false),
});

export type CreateBranchRequest = z.infer<typeof CreateBranchRequestSchema>;

/**
 * Response from create_branch command
 */
export const CreateBranchResponseSchema = z.object({
  nodeId: z.string(),
  requestId: z.string(),
});

export type CreateBranchResponse = z.infer<typeof CreateBranchResponseSchema>;

export const CreateLearningSessionRequestSchema = z.object({
  title: z.string(),
  description: z.string().default(''),
  question: z.string(),
  model: z.string(),
  thinkingEnabled: z.boolean().default(false),
});

export type CreateLearningSessionRequest = z.infer<typeof CreateLearningSessionRequestSchema>;

export const CreateLearningSessionResponseSchema = z.object({
  session: LearningSessionSchema,
  nodeId: z.string(),
  requestId: z.string(),
  generationError: z.string().nullable().optional(),
});

export type CreateLearningSessionResponse = z.infer<typeof CreateLearningSessionResponseSchema>;

// ============================================================================
// Learning Map / Organizer Types (P4)
// ============================================================================

/**
 * Learning order recommendation
 */
export const LearningOrderItemSchema = z.object({
  order: z.number(),
  nodeId: z.string(),
  rationale: z.string(),
});

export type LearningOrderItem = z.infer<typeof LearningOrderItemSchema>;

/**
 * Core insight extracted from the session
 */
export const CoreInsightSchema = z.object({
  title: z.string(),
  content: z.string(),
  sourceNodeIds: z.array(z.string()),
});

export type CoreInsight = z.infer<typeof CoreInsightSchema>;

/**
 * Unresolved question from the session
 */
export const UnresolvedQuestionSchema = z.object({
  question: z.string(),
  reason: z.string(),
  relatedNodeIds: z.array(z.string()),
});

export type UnresolvedQuestion = z.infer<typeof UnresolvedQuestionSchema>;

/**
 * Learning map draft output from AI organizer
 */
export const LearningMapDraftSchema = z.object({
  learningOrder: z.array(LearningOrderItemSchema),
  coreInsights: z.array(CoreInsightSchema),
  unresolvedQuestions: z.array(UnresolvedQuestionSchema),
});

export type LearningMapDraft = z.infer<typeof LearningMapDraftSchema>;

/**
 * Request to organize a session
 */
export const OrganizeSessionRequestSchema = z.object({
  sessionId: z.string(),
  model: z.string(),
});

export type OrganizeSessionRequest = z.infer<typeof OrganizeSessionRequestSchema>;

/**
 * Response from organize_session command
 */
export const OrganizeSessionResponseSchema = z.object({
  summaryPath: z.string(),
  learningMap: LearningMapDraftSchema,
});

export type OrganizeSessionResponse = z.infer<typeof OrganizeSessionResponseSchema>;
