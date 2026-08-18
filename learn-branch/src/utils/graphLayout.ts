import type { LearningNode } from '../types';

export interface GraphPosition {
  x: number;
  y: number;
}

interface RadialLayoutOptions {
  ringGap?: number;
}

function roundCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * A deterministic radial tree layout for the compact graph rail.
 *
 * Each subtree owns a stable angular sector sized by its leaf weight. This
 * keeps siblings together, prevents branch crossings, and avoids the visual
 * jitter of a force-directed layout when the graph is reopened.
 */
export function getRadialNodePositions(
  nodes: LearningNode[],
  { ringGap = 64 }: RadialLayoutOptions = {}
): Record<string, GraphPosition> {
  if (nodes.length === 0) return {};

  const nodeIds = new Set(nodes.map((node) => node.id));
  const childrenById = new Map<string, LearningNode[]>();

  for (const node of nodes) {
    if (!node.parentId || !nodeIds.has(node.parentId)) continue;
    const siblings = childrenById.get(node.parentId) ?? [];
    siblings.push(node);
    childrenById.set(node.parentId, siblings);
  }

  const roots = nodes.filter((node) => !node.parentId || !nodeIds.has(node.parentId));
  const layoutRoots = roots.length > 0 ? roots : [nodes[0]];
  const weightCache = new Map<string, number>();

  const getSubtreeWeight = (nodeId: string, visiting = new Set<string>()): number => {
    const cached = weightCache.get(nodeId);
    if (cached !== undefined) return cached;
    if (visiting.has(nodeId)) return 1;

    const children = childrenById.get(nodeId) ?? [];
    if (children.length === 0) {
      weightCache.set(nodeId, 1);
      return 1;
    }

    const nextVisiting = new Set(visiting).add(nodeId);
    const weight = children.reduce(
      (total, child) => total + getSubtreeWeight(child.id, nextVisiting),
      0
    );
    const safeWeight = Math.max(1, weight);
    weightCache.set(nodeId, safeWeight);
    return safeWeight;
  };

  const positions: Record<string, GraphPosition> = {};
  const placedIds = new Set<string>();

  const placeChildren = (
    parentId: string,
    startAngle: number,
    endAngle: number,
    depth: number,
    ancestry: Set<string>
  ) => {
    if (ancestry.has(parentId)) return;
    const children = childrenById.get(parentId) ?? [];
    if (children.length === 0) return;

    const totalWeight = children.reduce((total, child) => total + getSubtreeWeight(child.id), 0);
    let cursor = startAngle;
    const nextAncestry = new Set(ancestry).add(parentId);

    for (const child of children) {
      if (placedIds.has(child.id)) continue;
      const sectorSize = ((endAngle - startAngle) * getSubtreeWeight(child.id)) / totalWeight;
      const childStart = cursor;
      const childEnd = cursor + sectorSize;
      const angle = (childStart + childEnd) / 2;
      const radius = depth * ringGap;

      positions[child.id] = {
        x: roundCoordinate(Math.cos(angle) * radius),
        y: roundCoordinate(Math.sin(angle) * radius),
      };
      placedIds.add(child.id);
      placeChildren(child.id, childStart, childEnd, depth + 1, nextAncestry);
      cursor = childEnd;
    }
  };

  if (layoutRoots.length === 1) {
    const root = layoutRoots[0];
    positions[root.id] = { x: 0, y: 0 };
    placedIds.add(root.id);
    placeChildren(root.id, -Math.PI / 2, (Math.PI * 3) / 2, 1, new Set());
  } else {
    const sectorSize = (Math.PI * 2) / layoutRoots.length;
    layoutRoots.forEach((root, index) => {
      const startAngle = -Math.PI / 2 + index * sectorSize;
      const endAngle = startAngle + sectorSize;
      const angle = (startAngle + endAngle) / 2;
      positions[root.id] = {
        x: roundCoordinate(Math.cos(angle) * ringGap),
        y: roundCoordinate(Math.sin(angle) * ringGap),
      };
      placedIds.add(root.id);
      placeChildren(root.id, startAngle, endAngle, 2, new Set());
    });
  }

  // Cycles and malformed orphan chains should still remain visible.
  nodes.forEach((node, index) => {
    if (positions[node.id]) return;
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / nodes.length;
    const radius = ringGap * 1.5;
    positions[node.id] = {
      x: roundCoordinate(Math.cos(angle) * radius),
      y: roundCoordinate(Math.sin(angle) * radius),
    };
  });

  return positions;
}

export function getCompactNodePositions(nodes: LearningNode[]): Record<string, GraphPosition> {
  return getRadialNodePositions(nodes, { ringGap: 64 });
}
