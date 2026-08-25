import cytoscape, { type Core } from 'cytoscape';
import { afterEach, describe, expect, it } from 'vitest';
import { applyGraphTheme } from '../components/GraphCanvas';
import type { AppTheme } from '../theme/types';
import { getGraphThemeStyle } from '../utils/nodeStyles';

const graphs: Core[] = [];

function createStyledGraph(theme: AppTheme, compact: boolean) {
  const cy = cytoscape({
    headless: true,
    styleEnabled: true,
    elements: [
      { data: { id: 'parent' } },
      { data: { id: 'child' } },
      { data: { id: 'parent-child', source: 'parent', target: 'child' } },
    ],
  });

  graphs.push(cy);
  applyGraphTheme(cy, theme, compact);

  return {
    cy,
    edge: cy.$id('parent-child'),
  };
}

function asCytoscapeColor(hexColor: string) {
  const value = Number.parseInt(hexColor.slice(1), 16);
  return `rgb(${(value >> 16) & 0xff},${(value >> 8) & 0xff},${value & 0xff})`;
}

afterEach(() => {
  graphs.splice(0).forEach((cy) => cy.destroy());
});

describe('GraphCanvas relationship arrow styles', () => {
  for (const theme of ['watercolor', 'dark'] as const) {
    it(`uses the ${theme} base edge color for a single parent-to-child arrow`, () => {
      const { edge } = createStyledGraph(theme, true);
      const graphStyle = getGraphThemeStyle(theme);

      expect(edge.style('source-arrow-shape')).toBe('none');
      expect(edge.style('target-arrow-shape')).toBe('triangle');
      expect(edge.style('target-arrow-fill')).toBe('filled');
      expect(edge.style('line-color')).toBe(asCytoscapeColor(graphStyle.edge));
      expect(edge.style('target-arrow-color')).toBe(edge.style('line-color'));
    });

    for (const compact of [true, false]) {
      it(`keeps ${theme} emphasis arrows the same size in ${compact ? 'compact' : 'regular'} mode`, () => {
        const { edge } = createStyledGraph(theme, compact);
        const graphStyle = getGraphThemeStyle(theme);
        const baseArrowScale = edge.style('arrow-scale');
        const baseNodeDistance = edge.style('target-distance-from-node');

        edge.addClass('is-neighbor');
        expect(edge.style('line-color')).toBe(asCytoscapeColor(graphStyle.neighborEdge));
        expect(edge.style('target-arrow-color')).toBe(edge.style('line-color'));
        expect(edge.style('arrow-scale')).toBe(baseArrowScale);
        expect(edge.style('target-distance-from-node')).toBe(baseNodeDistance);

        edge.removeClass('is-neighbor').addClass('is-active-path');
        expect(edge.style('line-color')).toBe(asCytoscapeColor(graphStyle.activeEdge));
        expect(edge.style('target-arrow-color')).toBe(edge.style('line-color'));
        expect(edge.style('arrow-scale')).toBe(baseArrowScale);
        expect(edge.style('target-distance-from-node')).toBe(baseNodeDistance);
      });
    }

    it(`uses the ${theme} dimmed edge opacity token`, () => {
      const { edge } = createStyledGraph(theme, true);

      edge.addClass('is-dimmed');

      expect(Number(edge.style('line-opacity'))).toBe(getGraphThemeStyle(theme).dimmedEdgeOpacity);
    });
  }

  it.each([
    { compact: true, expectedScale: 0.6, expectedDistance: 2 },
    { compact: false, expectedScale: 0.75, expectedDistance: 2.5 },
  ])(
    'uses arrow scale $expectedScale and node distance $expectedDistance when compact=$compact',
    ({ compact, expectedScale, expectedDistance }) => {
      const { edge } = createStyledGraph('watercolor', compact);

      expect(Number(edge.style('arrow-scale'))).toBe(expectedScale);
      expect(Number.parseFloat(edge.style('target-distance-from-node'))).toBe(expectedDistance);
    }
  );
});
