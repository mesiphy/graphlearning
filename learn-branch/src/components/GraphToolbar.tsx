interface GraphToolbarProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onResetLayout: () => void;
  onOrganize?: () => void;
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
}: GraphToolbarProps) {
  return (
    <div className="graph-toolbar">
      <button className="toolbar-button" onClick={onZoomIn} title="Zoom In">
        <span className="icon">+</span>
      </button>
      <button className="toolbar-button" onClick={onZoomOut} title="Zoom Out">
        <span className="icon">−</span>
      </button>
      <button className="toolbar-button" onClick={onFitView} title="Fit View">
        <span className="icon">⊡</span>
      </button>
      <button className="toolbar-button" onClick={onResetLayout} title="Reset Layout">
        <span className="icon">↻</span>
      </button>
      {onOrganize && (
        <>
          <div className="toolbar-divider" />
          <button className="toolbar-button" onClick={onOrganize} title="Organize Session">
            <span className="icon">📋</span>
          </button>
        </>
      )}
    </div>
  );
}
