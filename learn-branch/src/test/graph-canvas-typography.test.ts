import cytoscape, { type Core } from 'cytoscape';
import { afterEach, describe, expect, it } from 'vitest';
import { applyGraphTheme } from '../components/GraphCanvas';
import type { AppTheme } from '../theme/types';
import { getGraphThemeStyle } from '../utils/nodeStyles';

const graphs: Core[] = [];

function createStyledNode(theme: AppTheme, compact: boolean) {
  const cy = cytoscape({
    headless: true,
    styleEnabled: true,
    elements: [{ data: { id: 'node', shortLabel: '知识节点' } }],
  });

  graphs.push(cy);
  applyGraphTheme(cy, theme, compact);
  return cy.$id('node');
}

afterEach(() => {
  graphs.splice(0).forEach((cy) => cy.destroy());
});

describe('GraphCanvas typography', () => {
  for (const theme of ['watercolor', 'dark'] as const) {
    it(`uses readable compact labels for the ${theme} theme`, () => {
      const node = createStyledNode(theme, true);

      expect(Number.parseFloat(node.style('font-size'))).toBe(15);
      expect(node.style('font-family')).toContain('Microsoft YaHei');
      expect(getGraphThemeStyle(theme).nodeFontFamily).toContain('Microsoft YaHei');
    });
  }

  it('keeps the regular canvas label size unchanged', () => {
    const node = createStyledNode('watercolor', false);

    expect(Number.parseFloat(node.style('font-size'))).toBe(13);
  });
});
