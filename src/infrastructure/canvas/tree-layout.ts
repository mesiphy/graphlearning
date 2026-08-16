import type { RebuiltLearningTree } from "../../domain/learning-tree";

export const CANVAS_TREE_NODE_WIDTH = 400;
export const CANVAS_TREE_NODE_HEIGHT = 280;
export const CANVAS_TREE_COLUMN_GAP = 240;
export const CANVAS_TREE_ROW_GAP = 100;

export interface TreeLayoutPosition {
  readonly nodeId: string;
  readonly depth: number;
  readonly preorderIndex: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface TreeLayoutResult {
  readonly positions: ReadonlyMap<string, TreeLayoutPosition>;
  readonly maxDepth: number;
  readonly maxY: number;
}

/**
 * Places depth on the horizontal axis and the stable preorder index on the
 * vertical axis. The persisted node-file order therefore determines every
 * position, and the fixed strides make overlap impossible.
 */
export function layoutLearningTree(
  tree: RebuiltLearningTree,
): TreeLayoutResult {
  const depths = new Map<string, number>();
  let maxDepth = 0;
  for (const node of tree.preorder) {
    const depth =
      node.parentId === null ? 0 : requireValue(depths, node.parentId) + 1;
    depths.set(node.id, depth);
    maxDepth = Math.max(maxDepth, depth);
  }

  const horizontalStride =
    CANVAS_TREE_NODE_WIDTH + CANVAS_TREE_COLUMN_GAP;
  const verticalStride = CANVAS_TREE_NODE_HEIGHT + CANVAS_TREE_ROW_GAP;
  const positions = new Map<string, TreeLayoutPosition>();
  let maxY = 0;
  for (const [preorderIndex, node] of tree.preorder.entries()) {
    const depth = requireValue(depths, node.id);
    const y = preorderIndex * verticalStride;
    positions.set(node.id, {
      nodeId: node.id,
      depth,
      preorderIndex,
      x: depth * horizontalStride,
      y,
      width: CANVAS_TREE_NODE_WIDTH,
      height: CANVAS_TREE_NODE_HEIGHT,
    });
    maxY = Math.max(maxY, y);
  }

  return { positions, maxDepth, maxY };
}

function requireValue(
  values: ReadonlyMap<string, number>,
  key: string,
): number {
  const value = values.get(key);
  if (value === undefined) {
    throw new Error("A learning-tree layout reference is missing.");
  }
  return value;
}
