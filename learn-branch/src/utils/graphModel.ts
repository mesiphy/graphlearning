import type { ElementDefinition } from 'cytoscape';
import type { LearningNode, LearningStatus, QuestionType } from '../types';

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  root: '根问题',
  prerequisite: '前置知识',
  clarification: '澄清问题',
  deepening: '深化理解',
  application: '应用场景',
  challenge: '挑战问题',
};

export const LEARNING_STATUS_LABELS: Record<LearningStatus, string> = {
  todo: '待学习',
  exploring: '探索中',
  understood: '已理解',
  uncertain: '存疑',
};

export interface GraphEmphasis {
  activeNodeIds: Set<string>;
  neighborNodeIds: Set<string>;
  activeEdgeIds: Set<string>;
  neighborEdgeIds: Set<string>;
}

export function getGraphEdgeId(sourceId: string, targetId: string): string {
  return `edge:${sourceId}:${targetId}`;
}

export function getShortGraphLabel(question: string, maxLength = 12): string {
  return question.length <= maxLength ? question : `${question.slice(0, maxLength)}…`;
}

export function filterGraphNodes(
  nodes: LearningNode[],
  statusFilter: LearningStatus[],
  searchQuery: string
): LearningNode[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  return nodes.filter((node) => {
    if (statusFilter.length > 0 && !statusFilter.includes(node.learningStatus)) return false;
    if (!normalizedQuery) return true;
    return (
      node.question.toLowerCase().includes(normalizedQuery) ||
      node.answerMarkdown.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function buildGraphElements(nodes: LearningNode[]): ElementDefinition[] {
  const visibleIds = new Set(nodes.map((node) => node.id));
  const elements: ElementDefinition[] = [];

  for (const node of nodes) {
    elements.push({
      classes: [
        `status-${node.learningStatus}`,
        node.parentId && visibleIds.has(node.parentId) ? '' : 'is-root',
      ]
        .filter(Boolean)
        .join(' '),
      data: {
        id: node.id,
        shortLabel: getShortGraphLabel(node.question),
        question: node.question,
        questionType: node.questionType,
        learningStatus: node.learningStatus,
      },
    });

    if (node.parentId && visibleIds.has(node.parentId)) {
      elements.push({
        data: {
          id: getGraphEdgeId(node.parentId, node.id),
          source: node.parentId,
          target: node.id,
        },
      });
    }
  }

  return elements;
}

export function getGraphEmphasis(
  nodes: LearningNode[],
  selectedNodeId: string | null | undefined
): GraphEmphasis {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const activeNodeIds = new Set<string>();
  const neighborNodeIds = new Set<string>();
  const activeEdgeIds = new Set<string>();
  const neighborEdgeIds = new Set<string>();

  if (!selectedNodeId || !nodeById.has(selectedNodeId)) {
    return { activeNodeIds, neighborNodeIds, activeEdgeIds, neighborEdgeIds };
  }

  let current = nodeById.get(selectedNodeId);
  const visited = new Set<string>();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    activeNodeIds.add(current.id);
    if (!current.parentId || !nodeById.has(current.parentId)) break;
    activeEdgeIds.add(getGraphEdgeId(current.parentId, current.id));
    current = nodeById.get(current.parentId);
  }

  const selected = nodeById.get(selectedNodeId);
  if (selected?.parentId && nodeById.has(selected.parentId)) {
    neighborNodeIds.add(selected.parentId);
    neighborEdgeIds.add(getGraphEdgeId(selected.parentId, selected.id));
  }

  for (const node of nodes) {
    if (node.parentId !== selectedNodeId) continue;
    neighborNodeIds.add(node.id);
    neighborEdgeIds.add(getGraphEdgeId(selectedNodeId, node.id));
  }

  return { activeNodeIds, neighborNodeIds, activeEdgeIds, neighborEdgeIds };
}
