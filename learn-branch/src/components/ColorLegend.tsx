/** Compact legend for the graph's intentionally restrained visual language. */
interface ColorLegendProps {
  compact?: boolean;
}

export default function ColorLegend({ compact = false }: ColorLegendProps) {
  return (
    <div className={`color-legend${compact ? ' compact' : ''}`}>
      <div className="legend-section">
        <h3>节点状态</h3>
        <div className="legend-items">
          <div className="legend-item">
            <span className="legend-dot graph-current" />
            <span className="legend-label">当前节点</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot graph-root" />
            <span className="legend-label">根问题</span>
          </div>
        </div>
      </div>

      <div className="legend-section">
        <h3>学习状态</h3>
        <div className="legend-items">
          <div className="legend-item">
            <span className="legend-ring status-todo" />
            <span className="legend-label">待学习</span>
          </div>
          <div className="legend-item">
            <span className="legend-ring status-exploring" />
            <span className="legend-label">探索中</span>
          </div>
          <div className="legend-item">
            <span className="legend-ring status-understood" />
            <span className="legend-label">已理解</span>
          </div>
          <div className="legend-item">
            <span className="legend-ring status-uncertain" />
            <span className="legend-label">存疑</span>
          </div>
        </div>
      </div>

      <p className="legend-note">箭头由父节点指向子节点；问题类型在悬停节点时显示。</p>
    </div>
  );
}
