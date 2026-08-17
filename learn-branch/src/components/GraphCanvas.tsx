import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import cytoscape, { Core, ElementDefinition } from 'cytoscape';
import { LearningNode } from '../types';
import { useUIStore } from '../stores/uiStore';
import {
  getNodeColor,
  getBorderColor,
  getBorderWidth,
  getNodeSize,
  getNodeLabel,
} from '../utils/nodeStyles';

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
        x: (index - (levelNodes.length - 1) / 2) * 112,
        y: depth * 112,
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
    nodesRef.current = nodes;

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

      const cy = cytoscape({
        container: containerRef.current,
        style: [
          {
            selector: 'node',
            style: {
              'background-color': 'data(bgColor)',
              label: 'data(label)',
              color: '#e8eaed',
              'text-valign': 'center',
              'text-halign': 'center',
              'font-size': compact ? '10px' : '11px',
              width: 'data(size)',
              height: 'data(size)',
              'border-width': 'data(borderWidth)',
              'border-color': 'data(borderColor)',
              'text-wrap': 'wrap',
              'text-overflow-wrap': 'anywhere',
              'text-max-width': compact ? '52px' : '55px',
            },
          },
          {
            selector: 'node:selected',
            style: {
              'border-width': 4,
              'border-color': '#6ee7b7',
            },
          },
          {
            selector: 'node:active',
            style: {
              'overlay-opacity': 0.2,
              'overlay-color': '#38bdf8',
            },
          },
          {
            selector: 'edge',
            style: {
              width: 2,
              'line-color': '#1e2636',
              'target-arrow-color': '#1e2636',
              'target-arrow-shape': 'triangle',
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
        // Add node with style mapping
        elements.push({
          data: {
            id: node.id,
            label: getNodeLabel(node.question, compact ? 10 : 30),
            bgColor: getNodeColor(node.questionType),
            borderColor: getBorderColor(node.learningStatus),
            borderWidth: getBorderWidth(node.learningStatus),
            size: getNodeSize(node.questionType),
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
