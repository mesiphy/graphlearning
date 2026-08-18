import { QuestionType, LearningStatus } from '../types';
import type { AppTheme } from '../theme/types';

/**
 * Theme-aware color palettes for node visualization.
 */
export const NODE_COLOR_PALETTES = {
  dark: {
    questionType: {
      root: '#38bdf8',
      prerequisite: '#a78bfa',
      clarification: '#fbbf24',
      deepening: '#6ee7b7',
      application: '#fb923c',
      challenge: '#f87171',
    },
    learningStatus: {
      todo: '#6b7280',
      exploring: '#38bdf8',
      understood: '#6ee7b7',
      uncertain: '#fbbf24',
    },
  },
  watercolor: {
    questionType: {
      root: '#4e7895',
      prerequisite: '#756f91',
      clarification: '#a07843',
      deepening: '#5f806c',
      application: '#b87955',
      challenge: '#a85d58',
    },
    learningStatus: {
      todo: '#7d7a73',
      exploring: '#547895',
      understood: '#68836f',
      uncertain: '#9a7439',
    },
  },
} as const;

export const GRAPH_THEME_STYLES = {
  dark: {
    nodeText: '#dbe5ef',
    nodeNeutral: '#94a3b8',
    nodeRoot: '#7dd3fc',
    nodeSelected: '#fb923c',
    nodeHover: '#cbd5e1',
    nodeSurface: '#101621',
    statusExploring: '#38bdf8',
    statusUncertain: '#fbbf24',
    edge: '#7f91a8',
    activeEdge: '#fb923c',
    neighborEdge: '#67c7ec',
    nodeShape: 'ellipse',
    nodeFontFamily: 'Microsoft YaHei, PingFang SC, Segoe UI, sans-serif',
    edgeWidth: 1.35,
    edgeOpacity: 0.72,
    neighborEdgeWidth: 1.85,
    neighborEdgeOpacity: 0.9,
    activeEdgeWidth: 2.4,
    activeEdgeOpacity: 0.96,
    dimmedOpacity: 0.58,
    dimmedEdgeOpacity: 0.46,
    labelBackground: '#101621',
  },
  watercolor: {
    nodeText: '#2f3d42',
    nodeNeutral: '#667983',
    nodeRoot: '#3f718f',
    nodeSelected: '#bd6949',
    nodeHover: '#4f6976',
    nodeSurface: '#fcf7ed',
    statusExploring: '#3f718f',
    statusUncertain: '#9a7439',
    edge: '#67777b',
    activeEdge: '#a95639',
    neighborEdge: '#507b92',
    nodeShape: 'ellipse',
    nodeFontFamily: 'STXingkai, HuaWen XingKai, STKaiti, KaiTi, Noto Serif SC, serif',
    edgeWidth: 1.35,
    edgeOpacity: 0.72,
    neighborEdgeWidth: 1.8,
    neighborEdgeOpacity: 0.88,
    activeEdgeWidth: 2.35,
    activeEdgeOpacity: 0.96,
    dimmedOpacity: 0.62,
    dimmedEdgeOpacity: 0.5,
    labelBackground: '#fbf6ec',
  },
} as const;

export function getNodePalette(theme: AppTheme) {
  return NODE_COLOR_PALETTES[theme];
}

export function getGraphThemeStyle(theme: AppTheme) {
  return GRAPH_THEME_STYLES[theme];
}

/**
 * Get node background color based on question type
 */
export function getNodeColor(questionType: QuestionType, theme: AppTheme): string {
  return getNodePalette(theme).questionType[questionType];
}

/**
 * Get node border color based on learning status
 */
export function getBorderColor(learningStatus: LearningStatus, theme: AppTheme): string {
  return getNodePalette(theme).learningStatus[learningStatus];
}

export function getGraphNodeSizes(compact: boolean) {
  return compact
    ? { regular: 12, root: 16, hover: 16, selected: 21 }
    : { regular: 15, root: 20, hover: 20, selected: 25 };
}
