import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import cytoscape, { Core, ElementDefinition } from 'cytoscape';
import { LearningNode, type LearningStatus, type QuestionType } from '../types';
import { useUIStore } from '../stores/uiStore';
import { useTheme } from '../theme/ThemeProvider';
import {
  getNodeColor,
  getBorderColor,
  getBorderStyle,
  getBorderWidth,
  getNodeDimensions,
  getNodeLabel,
  getGraphThemeStyle,
} from '../utils/nodeStyles';
import type { AppTheme } from '../theme/types';

interface GraphPosition {
  x: number;
  y: number;
}

export function getCompactNodePositions(nodes: LearningNode[]): Record<string, GraphPosition> {
  const visibleIds = new Set(nodes.map((node) => node.id));
  const depthById = new Map<string, number>();

  const findDepth = (node: LearningNode, visiting = new Set<string>()): number => {
    const cachedDepth = depthById.get(node.id);
    if (cachedDepth !== undefined) return cachedDepth;
    if (!node.parentId || !visibleIds.has(node.parentId) || visiting.has(node.id)) {
      depthById.set(node.id, 0);
      return 0;
    }

    const parent = nodes.find((candidate) => candidate.id === node.parentId);
    if (!parent) return 0;
    const nextVisiting = new Set(visiting).add(node.id);
    const depth = findDepth(parent, nextVisiting) + 1;
    depthById.set(node.id, depth);
    return depth;
  };

  const levels = new Map<number, LearningNode[]>();
  for (const node of nodes) {
    const depth = findDepth(node);
    levels.set(depth, [...(levels.get(depth) ?? []), node]);
  }

  const positions: Record<string, GraphPosition> = {};
  for (const [depth, levelNodes] of levels) {
    levelNodes.forEach((node, index) => {
      positions[node.id] = {
        x: (index - (levelNodes.length - 1) / 2) * 118,
        y: depth * 96,
      };
    });
  }
  return positions;
}

function runLayout(cy: Core, nodes: LearningNode[], compact: boolean) {
  if (compact) {
    const positions = getCompactNodePositions(nodes);
    cy.layout({
      name: 'preset',
      positions,
      fit: true,
      padding: 24,
    }).run();
    if (cy.zoom() > 1) {
      cy.zoom(1);
      cy.center();
    }
    return;
  }

  const rootNodes = nodes.filter((node) => !node.parentId).map((node) => `#${node.id}`);
  cy.layout({
    name: 'breadthfirst',
    directed: true,
    roots: rootNodes.length > 0 ? rootNodes : undefined,
    spacingFactor: 1.5,
    padding: 50,
  }).run();
}

function applyGraphTheme(cy: Core, theme: AppTheme, compact: boolean) {
  const graphStyle = getGraphThemeStyle(theme);

  cy.style()
    .selector('node')
    .style({
      color: graphStyle.nodeText,
      shape: graphStyle.nodeShape,
      'font-family': graphStyle.nodeFontFamily,
      'font-size': theme === 'watercolor' ? (compact ? '13px' : '14px') : compact ? '10px' : '11px',
      'background-opacity': graphStyle.nodeBackgroundOpacity,
      'text-max-width':
        theme === 'watercolor' ? (compact ? '92px' : '108px') : compact ? '52px' : '55px',
    })
    .selector('node:selected')
    .style({
      color: graphStyle.selectedNodeText,
      'background-color': graphStyle.selectedBackground,
      'border-color': graphStyle.selectedBorder,
      'outline-color': graphStyle.selectedOutline,
      'outline-opacity': theme === 'watercolor' ? 0.72 : 0,
      'outline-width': theme === 'watercolor' ? 3 : 0,
      'outline-offset': theme === 'watercolor' ? 2 : 0,
    })
    .selector('node:active')
    .style({ 'overlay-color': graphStyle.activeOverlay })
    .selector('edge')
    .style({
      width: graphStyle.edgeWidth,
      'line-color': graphStyle.edge,
      'target-arrow-color': graphStyle.edge,
      'arrow-scale': graphStyle.arrowScale,
    })
    .update();

  cy.nodes().forEach((node) => {
    const questionType = node.data('questionType') as QuestionType;
    const learningStatus = node.data('learningStatus') as LearningStatus;
    const dimensions = getNodeDimensions(questionType, theme, compact);
    node.data('bgColor', getNodeColor(questionType, theme));
    node.data(
      'borderColor',
      theme === 'watercolor'
        ? getNodeColor(questionType, theme)
        : getBorderColor(learningStatus, theme)
    );
    node.data('nodeWidth', dimensions.width);
    node.data('nodeHeight', dimensions.height);
  });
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

/**
 * Graph canvas component using Cytoscape.js for tree visualization
 */
const GraphCanvas = forwardRef<GraphCanvasHandle, GraphCanvasProps>(
  ({ nodes, onNodeSelect, selectedNodeId, compact = false }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const cyRef = useRef<Core | null>(null);
    const nodesRef = useRef(nodes);
    const { statusFilter, searchQuery } = useUIStore();
    const { theme } = useTheme();
    const themeRef = useRef(theme);
    nodesRef.current = nodes;
    themeRef.current = theme;

    // Expose methods to parent via ref
    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        const cy = cyRef.current;
        if (!cy) return;
        const zoom = cy.zoom();
        cy.zoom({
          level: zoom * 1.2,
          renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
        });
      },
      zoomOut: () => {
        const cy = cyRef.current;
        if (!cy) return;
        const zoom = cy.zoom();
        cy.zoom({
          level: zoom / 1.2,
          renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
        });
      },
      fitView: () => {
        const cy = cyRef.current;
        if (!cy) return;
        cy.fit(undefined, 50);
      },
      resetLayout: () => {
        const cy = cyRef.current;
        if (!cy || nodes.length === 0) return;
        runLayout(cy, nodes, compact);
      },
    }));

    // Initialize Cytoscape instance
    useEffect(() => {
      if (!containerRef.current) return;

      const initialGraphStyle = getGraphThemeStyle(themeRef.current);

      const cy = cytoscape({
        container: containerRef.current,
        style: [
          {
            selector: 'node',
            style: {
              'background-color': 'data(bgColor)',
              label: 'data(label)',
              color: initialGraphStyle.nodeText,
              'text-valign': 'center',
              'text-halign': 'center',
              'font-size': compact ? '10px' : '11px',
              width: 'data(nodeWidth)',
              height: 'data(nodeHeight)',
              'border-width': 'data(borderWidth)',
              'border-color': 'data(borderColor)',
              'text-wrap': 'wrap',
              'text-overflow-wrap': 'anywhere',
              'text-max-width': compact ? '52px' : '55px',
            },
          },
          {
            selector: 'node.status-uncertain',
            style: {
              'border-style': 'dashed',
            },
          },
          {
            selector: 'node:selected',
            style: {
              'border-width': 4,
              'border-color': initialGraphStyle.selectedBorder,
              'background-color': initialGraphStyle.selectedBackground,
              color: initialGraphStyle.selectedNodeText,
            },
          },
          {
            selector: 'node:active',
            style: {
              'overlay-opacity': 0.2,
              'overlay-color': initialGraphStyle.activeOverlay,
            },
          },
          {
            selector: 'edge',
            style: {
              width: initialGraphStyle.edgeWidth,
              'line-color': initialGraphStyle.edge,
              'target-arrow-color': initialGraphStyle.edge,
              'target-arrow-shape': 'triangle',
              'arrow-scale': initialGraphStyle.arrowScale,
              'curve-style': 'bezier',
            },
          },
        ],
        layout: {
          name: 'breadthfirst',
          directed: true,
          roots: undefined,
          spacingFactor: compact ? 1.15 : 1.5,
        },
        userZoomingEnabled: true,
        userPanningEnabled: true,
        boxSelectionEnabled: false,
      });

      cyRef.current = cy;
      applyGraphTheme(cy, themeRef.current, compact);

      // Handle node selection
      cy.on('tap', 'node', (evt) => {
        const nodeId = evt.target.id();
        onNodeSelect?.(nodeId);
      });

      // Handle background tap (deselect)
      cy.on('tap', (evt) => {
        if (evt.target === cy) {
          onNodeSelect?.(null);
        }
      });

      // Enable node dragging
      cy.on('grab', 'node', () => {
        cy.autoungrabify(false);
      });

      // Node hover effects - show full question text as tooltip
      cy.on('mouseover', 'node', (evt) => {
        const node = evt.target;
        const question = nodesRef.current.find((n) => n.id === node.id())?.question;
        if (question) {
          node.data('originalLabel', node.data('label'));
          node.style('label', question);
        }
      });

      cy.on('mouseout', 'node', (evt) => {
        const node = evt.target;
        const originalLabel = node.data('originalLabel');
        if (originalLabel) {
          node.style('label', originalLabel);
        }
      });

      // Keyboard shortcuts
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey) {
          if (e.key === '0') {
            e.preventDefault();
            cy.fit(undefined, 50);
          } else if (e.key === '+' || e.key === '=') {
            e.preventDefault();
            const zoom = cy.zoom();
            cy.zoom({
              level: zoom * 1.2,
              renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
            });
          } else if (e.key === '-') {
            e.preventDefault();
            const zoom = cy.zoom();
            cy.zoom({
              level: zoom / 1.2,
              renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
            });
          }
        }
      };

      window.addEventListener('keydown', handleKeyDown);

      const resizeObserver =
        typeof ResizeObserver === 'undefined'
          ? null
          : new ResizeObserver(() => {
              cy.resize();
              window.requestAnimationFrame(() => {
                if (!cy.destroyed() && cy.elements().length > 0) {
                  cy.fit(undefined, compact ? 24 : 50);
                  if (compact && cy.zoom() > 1) {
                    cy.zoom(1);
                    cy.center();
                  }
                }
              });
            });
      resizeObserver?.observe(containerRef.current);

      return () => {
        resizeObserver?.disconnect();
        window.removeEventListener('keydown', handleKeyDown);
        cy.destroy();
        cyRef.current = null;
      };
    }, [compact, onNodeSelect]);

    useEffect(() => {
      const cy = cyRef.current;
      if (!cy) return;
      applyGraphTheme(cy, theme, compact);
    }, [compact, theme]);

    // Update graph when nodes change
    useEffect(() => {
      const cy = cyRef.current;
      if (!cy) return;

      // Apply filters
      const filteredNodes = nodes.filter((node) => {
        // Status filter
        if (statusFilter.length > 0 && !statusFilter.includes(node.learningStatus)) {
          return false;
        }

        // Search filter
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          const matchesQuestion = node.question.toLowerCase().includes(query);
          const matchesAnswer = node.answerMarkdown.toLowerCase().includes(query);
          return matchesQuestion || matchesAnswer;
        }

        return true;
      });

      // Convert LearningNode to Cytoscape elements
      const elements: ElementDefinition[] = [];

      filteredNodes.forEach((node) => {
        const dimensions = getNodeDimensions(node.questionType, themeRef.current, compact);
        // Add node with style mapping
        elements.push({
          classes:
            getBorderStyle(node.learningStatus) === 'dashed' ? 'status-uncertain' : undefined,
          data: {
            id: node.id,
            label: getNodeLabel(node.question, compact ? 10 : 30),
            questionType: node.questionType,
            learningStatus: node.learningStatus,
            bgColor: getNodeColor(node.questionType, themeRef.current),
            borderColor:
              themeRef.current === 'watercolor'
                ? getNodeColor(node.questionType, themeRef.current)
                : getBorderColor(node.learningStatus, themeRef.current),
            borderWidth: getBorderWidth(node.learningStatus),
            nodeWidth: dimensions.width,
            nodeHeight: dimensions.height,
          },
        });

        // Add edge from parent (only if parent is also visible)
        if (node.parentId && filteredNodes.some((n) => n.id === node.parentId)) {
          elements.push({
            data: {
              id: `${node.parentId}-${node.id}`,
              source: node.parentId,
              target: node.id,
            },
          });
        }
      });

      // Update graph
      cy.elements().remove();
      cy.add(elements);

      // Run layout
      runLayout(cy, filteredNodes, compact);
    }, [compact, nodes, statusFilter, searchQuery]);

    // Update selection when selectedNodeId changes
    useEffect(() => {
      const cy = cyRef.current;
      if (!cy) return;

      cy.$('node').unselect();
      if (selectedNodeId) {
        cy.$(`#${selectedNodeId}`).select();
      }
    }, [selectedNodeId]);

    return (
      <div
        ref={containerRef}
        className={`graph-canvas${compact ? ' compact' : ''}`}
        style={{ width: '100%', height: '100%' }}
      />
    );
  }
);

GraphCanvas.displayName = 'GraphCanvas';

export default GraphCanvas;
