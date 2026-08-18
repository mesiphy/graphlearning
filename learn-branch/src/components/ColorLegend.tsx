import { useTheme } from '../theme/ThemeProvider';
import { getNodePalette } from '../utils/nodeStyles';

/**
 * Color legend component for the graph visualization
 */
interface ColorLegendProps {
  compact?: boolean;
}

export default function ColorLegend({ compact = false }: ColorLegendProps) {
  const { theme } = useTheme();
  const palette = getNodePalette(theme);

  return (
    <div className={`color-legend${compact ? ' compact' : ''}`}>
      <div className="legend-section">
        <h3>问题类型</h3>
        <div className="legend-items">
          <div className="legend-item">
            <span
              className="legend-type-outline"
              style={{ borderColor: palette.questionType.root }}
            />
            <span className="legend-label">根节点</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-type-outline"
              style={{ borderColor: palette.questionType.prerequisite }}
            />
            <span className="legend-label">前置知识</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-type-outline"
              style={{ borderColor: palette.questionType.clarification }}
            />
            <span className="legend-label">澄清问题</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-type-outline"
              style={{ borderColor: palette.questionType.deepening }}
            />
            <span className="legend-label">深化理解</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-type-outline"
              style={{ borderColor: palette.questionType.application }}
            />
            <span className="legend-label">应用场景</span>
          </div>
          <div className="legend-item">
            <span
              className="legend-type-outline"
              style={{ borderColor: palette.questionType.challenge }}
            />
            <span className="legend-label">挑战问题</span>
          </div>
        </div>
      </div>

      <div className="legend-section">
        <h3>学习状态</h3>
        <div className="legend-items">
          <div className="legend-item">
            <span
              className={`legend-ring status-todo${theme === 'watercolor' ? ' neutral' : ''}`}
              style={{ borderColor: palette.learningStatus.todo }}
            />
            <span className="legend-label">待学习</span>
          </div>
          <div className="legend-item">
            <span
              className={`legend-ring status-exploring${theme === 'watercolor' ? ' neutral' : ''}`}
              style={{ borderColor: palette.learningStatus.exploring }}
            />
            <span className="legend-label">探索中</span>
          </div>
          <div className="legend-item">
            <span
              className={`legend-ring status-understood${theme === 'watercolor' ? ' neutral' : ''}`}
              style={{ borderColor: palette.learningStatus.understood }}
            />
            <span className="legend-label">已理解</span>
          </div>
          <div className="legend-item">
            <span
              className={`legend-ring status-uncertain${theme === 'watercolor' ? ' neutral' : ''}`}
              style={{ borderColor: palette.learningStatus.uncertain }}
            />
            <span className="legend-label">存疑</span>
          </div>
        </div>
      </div>
    </div>
  );
}
