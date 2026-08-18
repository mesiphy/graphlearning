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
    nodeText: '#e8eaed',
    selectedNodeText: '#e8eaed',
    selectedBackground: 'data(bgColor)',
    selectedBorder: '#6ee7b7',
    selectedOutline: 'transparent',
    activeOverlay: '#38bdf8',
    edge: '#1e2636',
    nodeShape: 'ellipse',
    nodeFontFamily: 'Microsoft YaHei, PingFang SC, Segoe UI, sans-serif',
    nodeBackgroundOpacity: 1,
    edgeWidth: 2,
    arrowScale: 1,
  },
  watercolor: {
    nodeText: '#26343c',
    selectedNodeText: '#203747',
    selectedBackground: 'transparent',
    selectedBorder: 'data(borderColor)',
    selectedOutline: '#a8bdc9',
    activeOverlay: '#718da1',
    edge: '#756958',
    nodeShape: 'round-rectangle',
    nodeFontFamily: 'STXingkai, HuaWen XingKai, STKaiti, KaiTi, Noto Serif SC, serif',
    nodeBackgroundOpacity: 0,
    edgeWidth: 1.4,
    arrowScale: 0.72,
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

/**
 * Get border width based on learning status
 */
export function getBorderWidth(learningStatus: LearningStatus): number {
  if (learningStatus === 'todo') return 1;
  if (learningStatus === 'understood') return 3;
  return 2;
}

export function getBorderStyle(learningStatus: LearningStatus): 'solid' | 'dashed' {
  return learningStatus === 'uncertain' ? 'dashed' : 'solid';
}

/**
 * Get node size based on question type
 * Root nodes are larger to emphasize hierarchy
 */
export function getNodeSize(questionType: QuestionType): number {
  return questionType === 'root' ? 80 : 60;
}

/**
 * Keep the dark graph circular while the watercolor graph uses paper-label nodes.
 */
export function getNodeDimensions(
  questionType: QuestionType,
  theme: AppTheme,
  compact: boolean
): { width: number; height: number } {
  if (theme === 'dark') {
    const size = getNodeSize(questionType);
    return { width: size, height: size };
  }

  if (compact) {
    return questionType === 'root' ? { width: 118, height: 46 } : { width: 104, height: 42 };
  }

  return questionType === 'root' ? { width: 138, height: 52 } : { width: 120, height: 46 };
}

/**
 * Get node label with truncation
 */
export function getNodeLabel(question: string, maxLength: number = 30): string {
  if (question.length <= maxLength) {
    return question;
  }
  return question.slice(0, maxLength) + '...';
}
