import { QuestionType, LearningStatus } from '../types';

/**
 * Color palette for node visualization
 */
export const NODE_COLORS = {
  // Question types
  questionType: {
    root: '#38bdf8', // Cyan - primary
    prerequisite: '#a78bfa', // Purple
    clarification: '#fbbf24', // Amber
    deepening: '#6ee7b7', // Emerald
    application: '#fb923c', // Orange
    challenge: '#f87171', // Red
  },
  // Learning status (border colors)
  learningStatus: {
    todo: '#6b7280', // Gray
    exploring: '#38bdf8', // Cyan
    understood: '#6ee7b7', // Emerald
    uncertain: '#fbbf24', // Amber
  },
} as const;

/**
 * Get node background color based on question type
 */
export function getNodeColor(questionType: QuestionType): string {
  return NODE_COLORS.questionType[questionType];
}

/**
 * Get node border color based on learning status
 */
export function getBorderColor(learningStatus: LearningStatus): string {
  return NODE_COLORS.learningStatus[learningStatus];
}

/**
 * Get border width based on learning status
 */
export function getBorderWidth(learningStatus: LearningStatus): number {
  return learningStatus === 'understood' ? 4 : 2;
}

/**
 * Get node size based on question type
 * Root nodes are larger to emphasize hierarchy
 */
export function getNodeSize(questionType: QuestionType): number {
  return questionType === 'root' ? 80 : 60;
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
