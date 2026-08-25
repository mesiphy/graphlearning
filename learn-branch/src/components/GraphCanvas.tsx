import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import cytoscape, { type Core, type NodeSingular } from 'cytoscape';
import type { LearningNode } from '../types';
import { useUIStore } from '../stores/uiStore';
import { useTheme } from '../theme/ThemeProvider';
import type { AppTheme } from '../theme/types';
import { getCompactNodePositions, getRadialNodePositions } from '../utils/graphLayout';
import { buildGraphElements, filterGraphNodes, getGraphEmphasis } from '../utils/graphModel';
import { getGraphNodeSizes, getGraphThemeStyle } from '../utils/nodeStyles';
import GraphTooltip from './GraphTooltip';

export { getCompactNodePositions } from '../utils/graphLayout';

const LABEL_ZOOM_THRESHOLD = 1.22;

interface TooltipState {
  node: LearningNode;
  x: number;
  y: number;
}

function fitGraph(cy: Core, compact: boolean) {
  if (cy.elements().length === 0) return;
  cy.fit(cy.elements(), compact ? 32 : 50);
  const maximumFitZoom = compact ? 1.08 : 1.2;
  if (cy.zoom() > maximumFitZoom) {
    cy.zoom({
      level: maximumFitZoom,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
    cy.center();
  }
}

function runLayout(cy: Core, nodes: LearningNode[], compact: boolean) {
  const positions = compact
    ? getCompactNodePositions(nodes)
    : getRadialNodePositions(nodes, { ringGap: 92 });

  cy.layout({
    name: 'preset',
    positions,
    fit: false,
    animate: false,
  }).run();
  fitGraph(cy, compact);
}

export function applyGraphTheme(cy: Core, theme: AppTheme, compact: boolean) {
  const graphStyle = getGraphThemeStyle(theme);
  const sizes = getGraphNodeSizes(compact);
  const labelFontSize = compact ? 15 : 13;
  const arrowScale = compact ? 0.6 : 0.75;
  const arrowNodeDistance = compact ? 2 : 2.5;

  cy.style()
    .selector('node')
    .style({
      shape: graphStyle.nodeShape,
      width: sizes.regular,
      height: sizes.regular,
      'background-color': graphStyle.nodeSurface,
      'background-opacity': 0.96,
      'border-width': 1.5,
      'border-color': graphStyle.nodeNeutral,
      'border-style': 'solid',
      label: '',
      color: graphStyle.nodeText,
      'font-family': graphStyle.nodeFontFamily,
      'font-size': labelFontSize,
      'font-weight': 500,
      'text-halign': 'right',
      'text-valign': 'center',
      'text-margin-x': 8,
      'text-wrap': 'wrap',
      'text-overflow-wrap': 'anywhere',
      'text-max-width': compact ? '124px' : '150px',
      'text-background-color': graphStyle.labelBackground,
      'text-background-opacity': 0.96,
      'text-background-padding': compact ? '5px' : '4px',
      'text-background-shape': 'roundrectangle',
      'text-border-color': graphStyle.edge,
      'text-border-opacity': 0.3,
      'text-border-width': 0.75,
      'overlay-opacity': 0,
      'underlay-opacity': 0,
      opacity: 1,
    })
    .selector('node.status-todo')
    .style({
      'background-color': graphStyle.nodeSurface,
      'background-opacity': 0.96,
      'border-width': 1.7,
      'border-color': graphStyle.nodeNeutral,
      'border-style': 'solid',
    })
    .selector('node.status-exploring')
    .style({
      'background-color': graphStyle.nodeSurface,
      'background-opacity': 1,
      'border-width': 2.2,
      'border-color': graphStyle.statusExploring,
      'border-style': 'solid',
    })
    .selector('node.status-understood')
    .style({
      'background-color': graphStyle.nodeNeutral,
      'background-opacity': 1,
      'border-width': 1.3,
      'border-color': graphStyle.nodeSurface,
    })
    .selector('node.status-uncertain')
    .style({
      'background-color': graphStyle.nodeNeutral,
      'background-opacity': 0.76,
      'border-width': 1.7,
      'border-color': graphStyle.statusUncertain,
      'border-style': 'dashed',
    })
    .selector('node.is-root')
    .style({
      width: sizes.root,
      height: sizes.root,
      'background-color': graphStyle.nodeRoot,
      'background-opacity': 1,
      'border-width': 1.6,
      'border-color': graphStyle.nodeSurface,
    })
    .selector('node.is-neighbor')
    .style({
      'border-width': 1.7,
      'border-color': graphStyle.neighborEdge,
      'underlay-color': graphStyle.neighborEdge,
      'underlay-opacity': 0.1,
      'underlay-padding': 4,
    })
    .selector('node.is-active-path')
    .style({
      'border-width': 1.9,
      'border-color': graphStyle.activeEdge,
      'underlay-color': graphStyle.activeEdge,
      'underlay-opacity': 0.14,
      'underlay-padding': 4,
    })
    .selector('node.is-hovered')
    .style({
      width: sizes.hover,
      height: sizes.hover,
      'background-color': graphStyle.nodeHover,
      'background-opacity': 1,
      'border-width': 1.6,
      'border-color': graphStyle.nodeSurface,
      'underlay-color': graphStyle.nodeHover,
      'underlay-opacity': 0.22,
      'underlay-padding': 6,
    })
    .selector('node.is-dimmed')
    .style({ opacity: graphStyle.dimmedOpacity })
    .selector('node.shows-label')
    .style({ label: 'data(shortLabel)' })
    .selector('node.zoom-label')
    .style({ label: 'data(shortLabel)' })
    .selector('node:selected')
    .style({
      width: sizes.selected,
      height: sizes.selected,
      'background-color': graphStyle.nodeSelected,
      'background-opacity': 1,
      'border-width': 2,
      'border-color': graphStyle.nodeSurface,
      'underlay-color': graphStyle.nodeSelected,
      'underlay-opacity': 0.32,
      'underlay-padding': 7,
      opacity: 1,
      label: 'data(shortLabel)',
      'font-weight': 600,
    })
    .selector('edge')
    .style({
      width: graphStyle.edgeWidth,
      'line-color': graphStyle.edge,
      'line-opacity': graphStyle.edgeOpacity,
      'curve-style': 'straight',
      'target-arrow-shape': 'triangle',
      'target-arrow-fill': 'filled',
      'target-arrow-color': graphStyle.edge,
      'arrow-scale': arrowScale,
      'target-distance-from-node': arrowNodeDistance,
      'source-arrow-shape': 'none',
      opacity: 1,
      'overlay-opacity': 0,
    })
    .selector('edge.is-dimmed')
    .style({
      'line-opacity': graphStyle.dimmedEdgeOpacity,
      opacity: 1,
    })
    .selector('edge.is-neighbor')
    .style({
      width: graphStyle.neighborEdgeWidth,
      'line-color': graphStyle.neighborEdge,
      'target-arrow-color': graphStyle.neighborEdge,
      'line-opacity': graphStyle.neighborEdgeOpacity,
      opacity: 1,
    })
    .selector('edge.is-active-path')
    .style({
      width: graphStyle.activeEdgeWidth,
      'line-color': graphStyle.activeEdge,
      'target-arrow-color': graphStyle.activeEdge,
      'line-opacity': graphStyle.activeEdgeOpacity,
      opacity: 1,
    })
    .update();
}

function updateSemanticLabels(cy: Core) {
  const showZoomLabels = cy.zoom() >= LABEL_ZOOM_THRESHOLD;
  cy.batch(() => {
    cy.nodes().toggleClass('zoom-label', showZoomLabels);
  });
}

function applyGraphEmphasis(
  cy: Core,
  nodes: LearningNode[],
  selectedNodeId: string | null | undefined
) {
  const emphasis = getGraphEmphasis(nodes, selectedNodeId);

  cy.batch(() => {
    cy.nodes().unselect().removeClass('is-dimmed is-active-path is-neighbor shows-label');
    cy.edges().removeClass('is-dimmed is-active-path is-neighbor');

    if (!selectedNodeId || !cy.getElementById(selectedNodeId).isNode()) {
      cy.nodes('.is-root').first().addClass('shows-label');
      return;
    }

    cy.nodes().addClass('is-dimmed');
    cy.edges().addClass('is-dimmed');

    emphasis.activeNodeIds.forEach((nodeId) => {
      cy.getElementById(nodeId).removeClass('is-dimmed').addClass('is-active-path');
    });
    emphasis.neighborNodeIds.forEach((nodeId) => {
      cy.getElementById(nodeId).removeClass('is-dimmed').addClass('is-neighbor');
    });
    emphasis.activeEdgeIds.forEach((edgeId) => {
      cy.getElementById(edgeId).removeClass('is-dimmed').addClass('is-active-path');
    });
    emphasis.neighborEdgeIds.forEach((edgeId) => {
      cy.getElementById(edgeId).removeClass('is-dimmed').addClass('is-neighbor');
    });

    cy.getElementById(selectedNodeId).removeClass('is-dimmed').addClass('shows-label').select();
  });
}

function ensureNodeIsVisible(cy: Core, node: NodeSingular) {
  const bounds = node.renderedBoundingBox();
  const margin = 34;
  const isOutsideViewport =
    bounds.x1 < margin ||
    bounds.y1 < margin ||
    bounds.x2 > cy.width() - margin ||
    bounds.y2 > cy.height() - margin;

  if (!isOutsideViewport) return;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduceMotion) {
    cy.center(node);
    return;
  }
  cy.animate({ center: { eles: node } }, { duration: 180 });
}

interface GraphCanvasProps {
  nodes: LearningNode[];
  onNodeSelect?: (nodeId: string | null) => void;
  selectedNodeId?: string | null;
  compact?: boolean;
}

export interface GraphCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fitView: () => void;
  resetLayout: () => void;
}

const GraphCanvas = forwardRef<GraphCanvasHandle, GraphCanvasProps>(
  ({ nodes, onNodeSelect, selectedNodeId, compact = false }, ref) => {
    const { statusFilter, searchQuery } = useUIStore();
    const { theme } = useTheme();
    const shellRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const cyRef = useRef<Core | null>(null);
    const nodesRef = useRef(nodes);
    const visibleNodesRef = useRef<LearningNode[]>(nodes);
    const selectedNodeIdRef = useRef(selectedNodeId);
    const onNodeSelectRef = useRef(onNodeSelect);
    const themeRef = useRef(theme);
    const [tooltip, setTooltip] = useState<TooltipState | null>(null);

    nodesRef.current = nodes;
    selectedNodeIdRef.current = selectedNodeId;
    onNodeSelectRef.current = onNodeSelect;
    themeRef.current = theme;

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        const cy = cyRef.current;
        if (!cy) return;
        cy.zoom({
          level: Math.min(cy.maxZoom(), cy.zoom() * 1.2),
          renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
        });
      },
      zoomOut: () => {
        const cy = cyRef.current;
        if (!cy) return;
        cy.zoom({
          level: Math.max(cy.minZoom(), cy.zoom() / 1.2),
          renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
        });
      },
      fitView: () => {
        const cy = cyRef.current;
        if (cy) fitGraph(cy, compact);
      },
      resetLayout: () => {
        const cy = cyRef.current;
        if (cy && visibleNodesRef.current.length > 0) {
          runLayout(cy, visibleNodesRef.current, compact);
          applyGraphEmphasis(cy, visibleNodesRef.current, selectedNodeIdRef.current);
          updateSemanticLabels(cy);
        }
      },
    }));

    useEffect(() => {
      if (!containerRef.current) return;

      const cy = cytoscape({
        container: containerRef.current,
        elements: [],
        style: [],
        minZoom: 0.32,
        maxZoom: 2.5,
        wheelSensitivity: 0.18,
        userZoomingEnabled: true,
        userPanningEnabled: true,
        boxSelectionEnabled: false,
        autoungrabify: compact,
      });

      cyRef.current = cy;
      applyGraphTheme(cy, themeRef.current, compact);

      cy.on('tap', 'node', (event) => {
        setTooltip(null);
        onNodeSelectRef.current?.(event.target.id());
      });
      cy.on('tap', (event) => {
        if (event.target === cy) onNodeSelectRef.current?.(null);
      });
      cy.on('mouseover', 'node', (event) => {
        const graphNode = event.target as NodeSingular;
        graphNode.addClass('is-hovered shows-label');
        const node = nodesRef.current.find((candidate) => candidate.id === graphNode.id());
        const shell = shellRef.current;
        if (!node || !shell) return;

        const position = graphNode.renderedPosition();
        const halfTooltipWidth = Math.min(108, Math.max(24, shell.clientWidth / 2 - 8));
        setTooltip({
          node,
          x: Math.max(halfTooltipWidth, Math.min(shell.clientWidth - halfTooltipWidth, position.x)),
          y: Math.max(18, position.y - 12),
        });
      });
      cy.on('mouseout', 'node', (event) => {
        const graphNode = event.target as NodeSingular;
        graphNode.removeClass('is-hovered');
        applyGraphEmphasis(cy, visibleNodesRef.current, selectedNodeIdRef.current);
        updateSemanticLabels(cy);
        setTooltip(null);
      });
      cy.on('zoom', () => updateSemanticLabels(cy));
      cy.on('pan', () => setTooltip(null));

      const resizeObserver =
        typeof ResizeObserver === 'undefined'
          ? null
          : new ResizeObserver(() => {
              cy.resize();
              window.requestAnimationFrame(() => {
                if (!cy.destroyed() && cy.elements().length > 0) {
                  fitGraph(cy, compact);
                  updateSemanticLabels(cy);
                }
              });
            });
      resizeObserver?.observe(containerRef.current);

      return () => {
        resizeObserver?.disconnect();
        cy.destroy();
        cyRef.current = null;
      };
    }, [compact]);

    useEffect(() => {
      const cy = cyRef.current;
      if (!cy) return;
      applyGraphTheme(cy, theme, compact);
      applyGraphEmphasis(cy, visibleNodesRef.current, selectedNodeIdRef.current);
      updateSemanticLabels(cy);
    }, [compact, theme]);

    useEffect(() => {
      const cy = cyRef.current;
      if (!cy) return;

      const visibleNodes = filterGraphNodes(nodes, statusFilter, searchQuery);
      visibleNodesRef.current = visibleNodes;
      cy.batch(() => {
        cy.elements().remove();
        cy.add(buildGraphElements(visibleNodes));
      });

      runLayout(cy, visibleNodes, compact);
      applyGraphEmphasis(cy, visibleNodes, selectedNodeIdRef.current);
      updateSemanticLabels(cy);
    }, [compact, nodes, searchQuery, statusFilter]);

    useEffect(() => {
      const cy = cyRef.current;
      if (!cy) return;
      applyGraphEmphasis(cy, visibleNodesRef.current, selectedNodeId);
      updateSemanticLabels(cy);

      if (selectedNodeId) {
        const selected = cy.getElementById(selectedNodeId);
        if (selected.isNode()) ensureNodeIsVisible(cy, selected as NodeSingular);
      }
    }, [selectedNodeId]);

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      const cy = cyRef.current;
      if (!cy || (!event.ctrlKey && !event.metaKey)) return;
      if (event.key === '0') {
        event.preventDefault();
        fitGraph(cy, compact);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        cy.zoom({
          level: Math.min(cy.maxZoom(), cy.zoom() * 1.2),
          renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
        });
      } else if (event.key === '-') {
        event.preventDefault();
        cy.zoom({
          level: Math.max(cy.minZoom(), cy.zoom() / 1.2),
          renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
        });
      }
    };

    return (
      <div
        ref={shellRef}
        className={`graph-canvas-shell${compact ? ' compact' : ''}`}
        role="application"
        aria-label="知识脉络图谱，箭头由父节点指向子节点，可缩放和平移"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        <div ref={containerRef} className="graph-canvas" />
        {tooltip ? <GraphTooltip {...tooltip} /> : null}
      </div>
    );
  }
);

GraphCanvas.displayName = 'GraphCanvas';

export default GraphCanvas;
