import type {
  LearningNodeV1,
  LearningStatus,
  QuestionType,
} from "../../domain/learning-node";
import type { RebuiltLearningTree } from "../../domain/learning-tree";
import type { StoredLearningNode } from "../../repositories/node-repository";
import { normalizeVaultPath } from "../../services/path-sanitizer";
import {
  JsonCanvasSchema,
  type CanvasColor,
  type CanvasEdge,
  type CanvasFileNode,
  type JsonCanvas,
} from "./json-canvas";
import {
  CANVAS_TREE_NODE_HEIGHT,
  CANVAS_TREE_NODE_WIDTH,
  CANVAS_TREE_ROW_GAP,
  layoutLearningTree,
} from "./tree-layout";

export interface CanvasWriterInput {
  readonly tree: RebuiltLearningTree;
  readonly nodeFiles: readonly StoredLearningNode[];
}

export class CanvasWriter {
  build(input: CanvasWriterInput): JsonCanvas {
    const recordsByNodeId = indexNodeFiles(input.tree, input.nodeFiles);
    const layout = layoutLearningTree(input.tree);
    const nodes: CanvasFileNode[] = input.tree.preorder.map((node) => {
      const record = requireNodeFile(recordsByNodeId, node.id);
      const position = layout.positions.get(node.id);
      if (position === undefined) {
        throw new Error("A Canvas layout position is missing.");
      }
      return {
        id: canvasNodeId(node.id),
        type: "file",
        file: normalizeVaultPath(record.filePath),
        x: position.x,
        y: position.y,
        width: position.width,
        height: position.height,
        color: learningStatusColor(node.learningStatus),
      };
    });

    const edges: CanvasEdge[] = [];
    for (const node of input.tree.preorder) {
      if (node.parentId === null) continue;
      const questionType = requireBranchQuestionType(node.questionType);
      edges.push({
        id: parentEdgeId(node.parentId, node.id),
        fromNode: canvasNodeId(node.parentId),
        fromSide: "right",
        fromEnd: "none",
        toNode: canvasNodeId(node.id),
        toSide: "left",
        toEnd: "arrow",
        color: questionTypeColor(questionType),
        label: questionTypeLabel(questionType),
      });
    }

    const summaryPath = input.tree.session.latestSummaryPath;
    if (summaryPath !== undefined) {
      nodes.push({
        id: summaryNodeId(input.tree.session.id),
        type: "file",
        file: normalizeVaultPath(summaryPath),
        x: 0,
        y:
          layout.maxY +
          CANVAS_TREE_NODE_HEIGHT +
          CANVAS_TREE_ROW_GAP,
        width: CANVAS_TREE_NODE_WIDTH,
        height: CANVAS_TREE_NODE_HEIGHT,
        color: "4",
      });
      edges.push({
        id: summaryEdgeId(input.tree.session.id),
        fromNode: canvasNodeId(input.tree.root.id),
        fromSide: "bottom",
        fromEnd: "none",
        toNode: summaryNodeId(input.tree.session.id),
        toSide: "top",
        toEnd: "arrow",
        color: "4",
        label: "学习总结",
      });
    }

    return JsonCanvasSchema.parse({ nodes, edges });
  }
}

function indexNodeFiles(
  tree: RebuiltLearningTree,
  nodeFiles: readonly StoredLearningNode[],
): ReadonlyMap<string, StoredLearningNode> {
  const records = new Map<string, StoredLearningNode>();
  for (const record of nodeFiles) {
    if (
      records.has(record.node.id) ||
      !tree.nodesById.has(record.node.id)
    ) {
      throw new Error("Canvas node-file records do not match the learning tree.");
    }
    records.set(record.node.id, record);
  }
  if (records.size !== tree.nodesById.size) {
    throw new Error("Canvas node-file records are incomplete.");
  }
  return records;
}

function requireNodeFile(
  records: ReadonlyMap<string, StoredLearningNode>,
  nodeId: string,
): StoredLearningNode {
  const record = records.get(nodeId);
  if (record === undefined) {
    throw new Error("A Canvas node file is missing.");
  }
  return record;
}

function canvasNodeId(nodeId: LearningNodeV1["id"]): string {
  return `learnbranch-node-${nodeId}`;
}

function summaryNodeId(sessionId: string): string {
  return `learnbranch-summary-${sessionId}`;
}

function parentEdgeId(parentId: string, childId: string): string {
  return `learnbranch-edge-${parentId}-${childId}`;
}

function summaryEdgeId(sessionId: string): string {
  return `learnbranch-edge-summary-${sessionId}`;
}

function requireBranchQuestionType(
  questionType: QuestionType,
): Exclude<QuestionType, "root"> {
  if (questionType === "root") {
    throw new Error("A non-root Canvas node has the root question type.");
  }
  return questionType;
}

function questionTypeLabel(questionType: Exclude<QuestionType, "root">): string {
  switch (questionType) {
    case "prerequisite":
      return "前置";
    case "clarification":
      return "澄清";
    case "deepening":
      return "深入";
    case "application":
      return "应用";
    case "challenge":
      return "挑战";
  }
}

function questionTypeColor(
  questionType: Exclude<QuestionType, "root">,
): CanvasColor {
  switch (questionType) {
    case "prerequisite":
      return "3";
    case "clarification":
      return "5";
    case "deepening":
      return "6";
    case "application":
      return "4";
    case "challenge":
      return "1";
  }
}

function learningStatusColor(status: LearningStatus): CanvasColor {
  switch (status) {
    case "todo":
      return "2";
    case "exploring":
      return "5";
    case "understood":
      return "4";
    case "uncertain":
      return "3";
  }
}
