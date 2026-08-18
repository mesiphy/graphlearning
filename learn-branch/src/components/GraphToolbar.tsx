import AppIcon from './AppIcon';

interface GraphToolbarProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onResetLayout: () => void;
  onOrganize?: () => void;
  compact?: boolean;
}

/**
 * Toolbar for graph canvas controls
 */
export default function GraphToolbar({
  onZoomIn,
  onZoomOut,
  onFitView,
  onResetLayout,
  onOrganize,
  compact = false,
}: GraphToolbarProps) {
  return (
    <div className={`graph-toolbar${compact ? ' compact' : ''}`} aria-label="图谱操作">
      <div className="graph-toolbar-actions">
        <button className="toolbar-button" onClick={onZoomIn} title="放大" aria-label="放大">
          <AppIcon name="zoom-in" />
        </button>
        <button className="toolbar-button" onClick={onZoomOut} title="缩小" aria-label="缩小">
          <AppIcon name="zoom-out" />
        </button>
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
          <>
            <div className="toolbar-divider" />
            <button
              className="toolbar-button"
              onClick={onOrganize}
              title="整理会话"
              aria-label="整理会话"
            >
              <AppIcon name="branch" />
            </button>
          </>
        )}
      </div>
      {compact && (
        <div className="graph-layout-status">
          <span>布局</span>
          <strong>自上而下</strong>
        </div>
      )}
    </div>
  );
}
