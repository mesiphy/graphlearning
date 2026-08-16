import { z } from "zod";

import { DomainUuidSchema } from "./domain-primitives";

const shortTextSchema = z.string().trim().min(1).max(500);
const bodyTextSchema = z.string().trim().min(1).max(10_000);
const nodeIdArraySchema = z.array(DomainUuidSchema).max(50);

export const LearningPathStepSchema = z
  .object({
    order: z.number().int().min(1).max(50),
    nodeId: DomainUuidSchema,
    title: shortTextSchema,
    reason: bodyTextSchema,
    prerequisiteNodeIds: nodeIdArraySchema,
  })
  .strict();

export const KeyInsightSchema = z
  .object({
    text: bodyTextSchema,
    sourceNodeIds: nodeIdArraySchema,
  })
  .strict();

export const UnresolvedQuestionSchema = z
  .object({
    question: bodyTextSchema,
    sourceNodeIds: nodeIdArraySchema,
    priority: z.enum(["high", "medium", "low"]),
  })
  .strict();

export const SideBranchSchema = z
  .object({
    title: shortTextSchema,
    sourceNodeIds: nodeIdArraySchema,
    reason: bodyTextSchema,
  })
  .strict();

export const SuggestedNextStepSchema = z
  .object({
    question: bodyTextSchema,
    basedOnNodeIds: nodeIdArraySchema,
  })
  .strict();

export const LearningMapDraftSchema = z
  .object({
    title: shortTextSchema,
    learningPath: z.array(LearningPathStepSchema).min(1).max(50),
    keyInsights: z.array(KeyInsightSchema).min(1).max(100),
    unresolvedQuestions: z.array(UnresolvedQuestionSchema).max(100),
    sideBranches: z.array(SideBranchSchema).max(100),
    suggestedNextStep: SuggestedNextStepSchema,
  })
  .strict();

export type LearningMapDraft = z.infer<typeof LearningMapDraftSchema>;

export type LearningMapValidationIssueCode =
  | "invalid_shape"
  | "unknown_node_id"
  | "empty_source"
  | "duplicate_reference"
  | "duplicate_order"
  | "non_sequential_order"
  | "duplicate_learning_path_node"
  | "invalid_dependency";

export interface LearningMapValidationIssue {
  readonly code: LearningMapValidationIssueCode;
  readonly path: string;
  readonly nodeId?: string;
}

export class LearningMapValidationError extends Error {
  constructor(readonly issues: readonly LearningMapValidationIssue[]) {
    super(toSafeValidationMessage(issues));
    this.name = "LearningMapValidationError";
  }
}

export function parseLearningMapDraft(
  value: unknown,
  allowedNodeIds: ReadonlySet<string>,
): LearningMapDraft {
  const parsed = LearningMapDraftSchema.safeParse(value);
  if (!parsed.success) {
    throw new LearningMapValidationError(
      parsed.error.issues.map((issue) => ({
        code: "invalid_shape",
        path: formatPath(issue.path),
      })),
    );
  }

  assertLearningMapSemantics(parsed.data, allowedNodeIds);
  return parsed.data;
}

export function assertLearningMapSemantics(
  draft: LearningMapDraft,
  allowedNodeIds: ReadonlySet<string>,
): void {
  const issues: LearningMapValidationIssue[] = [];
  const pathOrderByNodeId = new Map<string, number>();
  const seenOrders = new Set<number>();

  for (const [index, step] of draft.learningPath.entries()) {
    const path = `learningPath[${index}]`;
    checkAllowedId(step.nodeId, `${path}.nodeId`, allowedNodeIds, issues);

    if (seenOrders.has(step.order)) {
      issues.push({ code: "duplicate_order", path: `${path}.order` });
    }
    seenOrders.add(step.order);

    if (pathOrderByNodeId.has(step.nodeId)) {
      issues.push({
        code: "duplicate_learning_path_node",
        path: `${path}.nodeId`,
        nodeId: step.nodeId,
      });
    } else {
      pathOrderByNodeId.set(step.nodeId, step.order);
    }

    checkReferenceArray(
      step.prerequisiteNodeIds,
      `${path}.prerequisiteNodeIds`,
      allowedNodeIds,
      issues,
      false,
    );
  }

  const sortedOrders = [...seenOrders].sort((left, right) => left - right);
  if (
    sortedOrders.length !== draft.learningPath.length ||
    sortedOrders.some((order, index) => order !== index + 1)
  ) {
    issues.push({
      code: "non_sequential_order",
      path: "learningPath",
    });
  }

  for (const [index, step] of draft.learningPath.entries()) {
    for (const dependencyId of step.prerequisiteNodeIds) {
      const dependencyOrder = pathOrderByNodeId.get(dependencyId);
      if (
        dependencyId === step.nodeId ||
        dependencyOrder === undefined ||
        dependencyOrder >= step.order
      ) {
        issues.push({
          code: "invalid_dependency",
          path: `learningPath[${index}].prerequisiteNodeIds`,
          nodeId: dependencyId,
        });
      }
    }
  }

  for (const [index, insight] of draft.keyInsights.entries()) {
    checkReferenceArray(
      insight.sourceNodeIds,
      `keyInsights[${index}].sourceNodeIds`,
      allowedNodeIds,
      issues,
      true,
    );
  }
  for (const [index, question] of draft.unresolvedQuestions.entries()) {
    checkReferenceArray(
      question.sourceNodeIds,
      `unresolvedQuestions[${index}].sourceNodeIds`,
      allowedNodeIds,
      issues,
      true,
    );
  }
  for (const [index, branch] of draft.sideBranches.entries()) {
    checkReferenceArray(
      branch.sourceNodeIds,
      `sideBranches[${index}].sourceNodeIds`,
      allowedNodeIds,
      issues,
      true,
    );
  }
  checkReferenceArray(
    draft.suggestedNextStep.basedOnNodeIds,
    "suggestedNextStep.basedOnNodeIds",
    allowedNodeIds,
    issues,
    true,
  );

  if (issues.length > 0) throw new LearningMapValidationError(issues);
}

function checkReferenceArray(
  nodeIds: readonly string[],
  path: string,
  allowedNodeIds: ReadonlySet<string>,
  issues: LearningMapValidationIssue[],
  requireNonEmpty: boolean,
): void {
  if (requireNonEmpty && nodeIds.length === 0) {
    issues.push({ code: "empty_source", path });
  }

  const seen = new Set<string>();
  for (const nodeId of nodeIds) {
    if (seen.has(nodeId)) {
      issues.push({ code: "duplicate_reference", path, nodeId });
    }
    seen.add(nodeId);
    checkAllowedId(nodeId, path, allowedNodeIds, issues);
  }
}

function checkAllowedId(
  nodeId: string,
  path: string,
  allowedNodeIds: ReadonlySet<string>,
  issues: LearningMapValidationIssue[],
): void {
  if (!allowedNodeIds.has(nodeId)) {
    issues.push({ code: "unknown_node_id", path, nodeId });
  }
}

function formatPath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return "$";
  return path
    .map((segment, index) =>
      typeof segment === "number"
        ? `[${segment}]`
        : `${index === 0 ? "" : "."}${String(segment)}`,
    )
    .join("");
}

function toSafeValidationMessage(
  issues: readonly LearningMapValidationIssue[],
): string {
  const codes = [...new Set(issues.map((issue) => issue.code))];
  return `Learning map output is invalid: ${codes.join(", ")}.`;
}
