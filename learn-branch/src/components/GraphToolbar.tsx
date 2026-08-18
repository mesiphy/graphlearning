import AppIcon from './AppIcon';

interface GraphToolbarProps {
  onFitView: () => void;
  onResetLayout: () => void;
  onOrganize?: () => void;
  onToggleLegend?: () => void;
  legendOpen?: boolean;
  compact?: boolean;
}

/**
 * Toolbar for graph canvas controls
 */
export default function GraphToolbar({
  onFitView,
  onResetLayout,
  onOrganize,
  onToggleLegend,
  legendOpen = false,
  compact = false,
}: GraphToolbarProps) {
  return (
    <div className={`graph-toolbar${compact ? ' compact' : ''}`} aria-label="图谱操作">
      <div className="graph-toolbar-actions">
        <button
          className="toolbar-button"
          onClick={onFitView}
          title="适应视图"
          aria-label="适应视图"
        >
          <AppIcon name="fit" />
        </button>
        <button
          className="toolbar-button"
          onClick={onResetLayout}
          title="重新布局"
          aria-label="重新布局"
        >
          <AppIcon name="layout" />
        </button>
        {onOrganize && (
          <button
            className="toolbar-button"
            onClick={onOrganize}
            title="整理会话"
            aria-label="整理会话"
          >
            <AppIcon name="branch" />
          </button>
        )}
        {onToggleLegend && (
          <button
            className={`toolbar-button${legendOpen ? ' active' : ''}`}
            onClick={onToggleLegend}
            title={legendOpen ? '隐藏图例' : '查看图例'}
            aria-label={legendOpen ? '隐藏图例' : '查看图例'}
            aria-expanded={legendOpen}
          >
            <AppIcon name="info" />
          </button>
        )}
      </div>
    </div>
  );
}
