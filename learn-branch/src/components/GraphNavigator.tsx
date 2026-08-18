import { memo, useRef, useState } from 'react';
import type { LearningNode } from '../types';
import AppIcon from './AppIcon';
import ColorLegend from './ColorLegend';
import GraphCanvas, { type GraphCanvasHandle } from './GraphCanvas';
import GraphToolbar from './GraphToolbar';

interface GraphNavigatorProps {
  nodes: LearningNode[];
  selectedNodeId: string | null;
  onNodeSelect: (nodeId: string | null) => void;
  onCollapse: () => void;
  onOrganize?: () => void;
}

/** Compact graph used only for navigation between nodes. */
const GraphNavigator = memo(function GraphNavigator({
  nodes,
  selectedNodeId,
  onNodeSelect,
  onCollapse,
  onOrganize,
}: GraphNavigatorProps) {
  const graphRef = useRef<GraphCanvasHandle>(null);
  const [legendOpen, setLegendOpen] = useState(false);

  return (
    <section className="graph-navigator" aria-label="节点图谱导航">
      <header className="graph-navigator-header">
        <div className="graph-navigator-title">
          <AppIcon name="network" size={18} />
          <div>
            <p className="workspace-label">关系图谱</p>
            <strong>{nodes.length} 个节点</strong>
          </div>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onCollapse}
          aria-label="收起图谱"
          title="收起图谱"
        >
          <AppIcon name="chevron-left" />
        </button>
      </header>

      <GraphToolbar
        compact
        onZoomIn={() => graphRef.current?.zoomIn()}
        onZoomOut={() => graphRef.current?.zoomOut()}
        onFitView={() => graphRef.current?.fitView()}
        onResetLayout={() => graphRef.current?.resetLayout()}
        onOrganize={onOrganize}
      />

      <div className="graph-navigator-stage">
        {nodes.length > 0 ? (
          <GraphCanvas
            ref={graphRef}
            compact
            nodes={nodes}
            onNodeSelect={onNodeSelect}
            selectedNodeId={selectedNodeId}
          />
        ) : (
          <div className="empty-graph">当前会话还没有节点</div>
        )}
      </div>

      <div className="graph-navigator-footer">
        <p>点击节点后，详情会在中央更新。</p>
        <button
          type="button"
          className="text-button"
          onClick={() => setLegendOpen((value) => !value)}
          aria-expanded={legendOpen}
        >
          {legendOpen ? '隐藏图例' : '查看图例'}
        </button>
      </div>
      {legendOpen && <ColorLegend compact />}
    </section>
  );
});

export default GraphNavigator;
