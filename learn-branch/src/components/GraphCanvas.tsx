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

interface GraphCanvasProps {
  nodes: LearningNode[];
  onNodeSelect?: (nodeId: string | null) => void;
  selectedNodeId?: string | null;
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
  ({ nodes, onNodeSelect, selectedNodeId }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const cyRef = useRef<Core | null>(null);
    const { statusFilter, searchQuery } = useUIStore();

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
        const rootNodes = nodes.filter((n) => !n.parentId).map((n) => `#${n.id}`);
        const layout = cy.layout({
          name: 'breadthfirst',
          directed: true,
          roots: rootNodes.length > 0 ? rootNodes : undefined,
          spacingFactor: 1.5,
          padding: 50,
        });
        layout.run();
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
              'font-size': '11px',
              width: 'data(size)',
              height: 'data(size)',
              'border-width': 'data(borderWidth)',
              'border-color': 'data(borderColor)',
              'text-wrap': 'wrap',
              'text-overflow-wrap': 'anywhere',
              'text-max-width': '55px',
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
          spacingFactor: 1.5,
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
        const question = nodes.find((n) => n.id === node.id())?.question;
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

      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        cy.destroy();
        cyRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [onNodeSelect]);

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
            label: getNodeLabel(node.question),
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
      const rootNodes = filteredNodes.filter((n) => !n.parentId).map((n) => `#${n.id}`);
      const layout = cy.layout({
        name: 'breadthfirst',
        directed: true,
        roots: rootNodes.length > 0 ? rootNodes : undefined,
        spacingFactor: 1.5,
        padding: 50,
      });

      layout.run();
    }, [nodes, statusFilter, searchQuery]);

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
      <div ref={containerRef} className="graph-canvas" style={{ width: '100%', height: '100%' }} />
    );
  }
);

GraphCanvas.displayName = 'GraphCanvas';

export default GraphCanvas;
