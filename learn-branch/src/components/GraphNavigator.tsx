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
  onExportCanvas?: () => void;
  exportingCanvas?: boolean;
}

/** Compact relationship map used only for navigation between learning nodes. */
const GraphNavigator = memo(function GraphNavigator({
  nodes,
  selectedNodeId,
  onNodeSelect,
  onCollapse,
  onOrganize,
  onExportCanvas,
  exportingCanvas = false,
}: GraphNavigatorProps) {
  const graphRef = useRef<GraphCanvasHandle>(null);
  const [legendOpen, setLegendOpen] = useState(false);
  const selectedNode = nodes.find((node) => node.id === selectedNodeId);
  const rootNode = nodes.find((node) => !node.parentId);
  const focusNode = selectedNode ?? rootNode;

  return (
    <section className="graph-navigator" aria-label="知识脉络导航">
      <header className="graph-navigator-header">
        <div className="graph-navigator-title">
          <p className="workspace-label">知识脉络</p>
          <span>{nodes.length} 节点</span>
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
        <span>当前</span>
        <strong title={focusNode?.question}>{focusNode?.question ?? '选择节点查看关系'}</strong>
      </div>

      <GraphToolbar
        compact
        onFitView={() => graphRef.current?.fitView()}
        onResetLayout={() => graphRef.current?.resetLayout()}
        onOrganize={onOrganize}
        onExportCanvas={onExportCanvas}
        exportingCanvas={exportingCanvas}
        onToggleLegend={() => setLegendOpen((value) => !value)}
        legendOpen={legendOpen}
      />
      {legendOpen ? <ColorLegend compact /> : null}
    </section>
  );
});

export default GraphNavigator;
