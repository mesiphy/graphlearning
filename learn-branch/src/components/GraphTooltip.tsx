import type { CSSProperties } from 'react';
import type { LearningNode } from '../types';
import { LEARNING_STATUS_LABELS, QUESTION_TYPE_LABELS } from '../utils/graphModel';

interface GraphTooltipProps {
  node: LearningNode;
  x: number;
  y: number;
}

export default function GraphTooltip({ node, x, y }: GraphTooltipProps) {
  const style = { '--graph-tooltip-x': `${x}px`, '--graph-tooltip-y': `${y}px` } as CSSProperties;

  return (
    <div className="graph-tooltip" role="tooltip" style={style}>
      <strong>{node.question}</strong>
      <span>
        {QUESTION_TYPE_LABELS[node.questionType]} · {LEARNING_STATUS_LABELS[node.learningStatus]}
      </span>
    </div>
  );
}
