import { NODE_COLORS } from '../utils/nodeStyles';

/**
 * Color legend component for the graph visualization
 */
export default function ColorLegend() {
  return (
    <div className="color-legend">
      <div className="legend-section">
        <h3>Question Type</h3>
        <div className="legend-items">
          <div className="legend-item">
            <span
              className="legend-dot"
              style={{ backgroundColor: NODE_COLORS.questionType.root }}
            />
            <span className="legend-label">Root</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-dot"
              style={{ backgroundColor: NODE_COLORS.questionType.prerequisite }}
            />
            <span className="legend-label">Prerequisite</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-dot"
              style={{ backgroundColor: NODE_COLORS.questionType.clarification }}
            />
            <span className="legend-label">Clarification</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-dot"
              style={{ backgroundColor: NODE_COLORS.questionType.deepening }}
            />
            <span className="legend-label">Deepening</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-dot"
              style={{ backgroundColor: NODE_COLORS.questionType.application }}
            />
            <span className="legend-label">Application</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-dot"
              style={{ backgroundColor: NODE_COLORS.questionType.challenge }}
            />
            <span className="legend-label">Challenge</span>
          </div>
        </div>
      </div>

      <div className="legend-section">
        <h3>Learning Status</h3>
        <div className="legend-items">
          <div className="legend-item">
            <span
              className="legend-ring"
              style={{ borderColor: NODE_COLORS.learningStatus.todo }}
            />
            <span className="legend-label">To Do</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-ring"
              style={{ borderColor: NODE_COLORS.learningStatus.exploring }}
            />
            <span className="legend-label">Exploring</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-ring thick"
              style={{ borderColor: NODE_COLORS.learningStatus.understood }}
            />
            <span className="legend-label">Understood</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-ring"
              style={{ borderColor: NODE_COLORS.learningStatus.uncertain }}
            />
            <span className="legend-label">Uncertain</span>
          </div>
        </div>
      </div>
    </div>
  );
}
