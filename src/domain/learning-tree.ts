import type { LearningNodeV1 } from "./learning-node";
import type { LearningSessionV1 } from "./learning-session";

export type LearningTreeIssueCode =
  | "duplicate_node_id"
  | "session_mismatch"
  | "missing_root"
  | "unexpected_root"
  | "root_parent_mismatch"
  | "root_type_mismatch"
  | "missing_parent"
  | "self_parent"
  | "cycle";

export interface LearningTreeIssue {
  readonly code: LearningTreeIssueCode;
  readonly nodeId?: string;
  readonly relatedNodeId?: string;
}

export class LearningTreeValidationError extends Error {
  constructor(readonly issues: readonly LearningTreeIssue[]) {
    super(toSafeTreeErrorMessage(issues));
    this.name = "LearningTreeValidationError";
  }
}

export interface RebuiltLearningTree {
  readonly session: LearningSessionV1;
  readonly root: LearningNodeV1;
  readonly nodesById: ReadonlyMap<string, LearningNodeV1>;
  readonly childrenByParentId: ReadonlyMap<string, readonly LearningNodeV1[]>;
  readonly preorder: readonly LearningNodeV1[];
}

export function rebuildLearningTree(
  session: LearningSessionV1,
  nodes: readonly LearningNodeV1[],
): RebuiltLearningTree {
  const issues: LearningTreeIssue[] = [];
  const nodesById = new Map<string, LearningNodeV1>();

  for (const node of nodes) {
    if (nodesById.has(node.id)) {
      issues.push({ code: "duplicate_node_id", nodeId: node.id });
      continue;
    }
    nodesById.set(node.id, node);
  }

  for (const node of nodesById.values()) {
    if (node.sessionId !== session.id) {
      issues.push({
        code: "session_mismatch",
        nodeId: node.id,
        relatedNodeId: node.sessionId,
      });
    }

    if (node.id === session.rootNodeId) {
      if (node.parentId !== null) {
        issues.push({
          code: "root_parent_mismatch",
          nodeId: node.id,
          relatedNodeId: node.parentId,
        });
      }
      if (node.questionType !== "root") {
        issues.push({ code: "root_type_mismatch", nodeId: node.id });
      }
    } else if (node.parentId === null) {
      issues.push({ code: "unexpected_root", nodeId: node.id });
    }

    if (node.parentId === node.id) {
      issues.push({ code: "self_parent", nodeId: node.id });
    } else if (node.parentId !== null && !nodesById.has(node.parentId)) {
      issues.push({
        code: "missing_parent",
        nodeId: node.id,
        relatedNodeId: node.parentId,
      });
    }
  }

  const root = nodesById.get(session.rootNodeId);
  if (root === undefined) {
    issues.push({ code: "missing_root", relatedNodeId: session.rootNodeId });
  }

  detectCycles(nodesById, issues);
  if (issues.length > 0 || root === undefined) {
    throw new LearningTreeValidationError(issues);
  }

  const mutableChildren = new Map<string, LearningNodeV1[]>();
  for (const nodeId of nodesById.keys()) mutableChildren.set(nodeId, []);
  for (const node of nodesById.values()) {
    if (node.parentId !== null) mutableChildren.get(node.parentId)?.push(node);
  }

  const childrenByParentId = new Map<string, readonly LearningNodeV1[]>();
  for (const [nodeId, children] of mutableChildren) {
    childrenByParentId.set(nodeId, children);
  }

  const preorder: LearningNodeV1[] = [];
  const pending: LearningNodeV1[] = [root];
  while (pending.length > 0) {
    const node = pending.pop();
    if (node === undefined) continue;
    preorder.push(node);
    const children = childrenByParentId.get(node.id) ?? [];
    for (let index = children.length - 1; index >= 0; index -= 1) {
      const child = children[index];
      if (child !== undefined) pending.push(child);
    }
  }

  return { session, root, nodesById, childrenByParentId, preorder };
}

function detectCycles(
  nodesById: ReadonlyMap<string, LearningNodeV1>,
  issues: LearningTreeIssue[],
): void {
  const resolved = new Set<string>();
  const reportedCycles = new Set<string>();

  for (const start of nodesById.values()) {
    if (resolved.has(start.id)) continue;
    const path: string[] = [];
    const pathIndexes = new Map<string, number>();
    let current: LearningNodeV1 | undefined = start;

    while (current !== undefined && !resolved.has(current.id)) {
      const existingIndex = pathIndexes.get(current.id);
      if (existingIndex !== undefined) {
        const cycleIds = path.slice(existingIndex).sort();
        const cycleKey = cycleIds.join("|");
        if (!reportedCycles.has(cycleKey)) {
          reportedCycles.add(cycleKey);
          issues.push({ code: "cycle", nodeId: cycleIds[0] });
        }
        break;
      }

      pathIndexes.set(current.id, path.length);
      path.push(current.id);
      if (current.parentId === null || current.parentId === current.id) break;
      current = nodesById.get(current.parentId);
    }

    for (const nodeId of path) resolved.add(nodeId);
  }
}

function toSafeTreeErrorMessage(issues: readonly LearningTreeIssue[]): string {
  const labels: Record<LearningTreeIssueCode, string> = {
    duplicate_node_id: "duplicate node ID",
    session_mismatch: "node from another session",
    missing_root: "missing root node",
    unexpected_root: "unexpected root node",
    root_parent_mismatch: "root node with a parent",
    root_type_mismatch: "invalid root node type",
    missing_parent: "missing parent node",
    self_parent: "self-referencing parent",
    cycle: "parent cycle",
  };
  const uniqueLabels = [...new Set(issues.map((issue) => labels[issue.code]))];
  return `Learning tree is invalid: ${uniqueLabels.join(", ")}.`;
}
