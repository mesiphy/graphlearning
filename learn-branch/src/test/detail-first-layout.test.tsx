import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import GraphNavigator from '../components/GraphNavigator';
import MainLayout from '../layouts/MainLayout';
import type { LearningNode } from '../types';
import { getCompactNodePositions } from '../utils/graphLayout';
import { buildGraphElements, getGraphEdgeId, getGraphEmphasis } from '../utils/graphModel';

vi.mock('../components/GraphCanvas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../components/GraphCanvas')>();
  return {
    ...actual,
    default: () => <div data-testid="compact-graph-canvas" />,
  };
});

vi.mock('../theme/ThemeProvider', () => ({
  useTheme: () => ({ theme: 'dark', setTheme: vi.fn() }),
}));

describe('detail-first workspace layout', () => {
  it('places compact graph nodes in stable radial depth rings', () => {
    const nodes = [
      { id: 'root', parentId: null },
      { id: 'child', parentId: 'root' },
      { id: 'left', parentId: 'child' },
      { id: 'right', parentId: 'child' },
    ] as LearningNode[];

    const positions = getCompactNodePositions(nodes);
    expect(positions.root).toEqual({ x: 0, y: 0 });
    expect(Math.hypot(positions.child.x, positions.child.y)).toBeCloseTo(64, 2);
    expect(Math.hypot(positions.left.x, positions.left.y)).toBeCloseTo(128, 2);
    expect(Math.hypot(positions.right.x, positions.right.y)).toBeCloseTo(128, 2);
    expect(positions.left).not.toEqual(positions.right);
    expect(getCompactNodePositions(nodes)).toEqual(positions);
  });

  it('builds status classes and the selected ancestor emphasis path', () => {
    const nodes = [
      { id: 'root', parentId: null, learningStatus: 'understood', question: '根问题' },
      { id: 'child', parentId: 'root', learningStatus: 'exploring', question: '分支问题' },
      { id: 'leaf', parentId: 'child', learningStatus: 'todo', question: '叶子问题' },
    ] as LearningNode[];

    const elements = buildGraphElements(nodes);
    expect(elements[0].classes).toContain('status-understood');
    expect(elements[0].classes).toContain('is-root');

    const emphasis = getGraphEmphasis(nodes, 'leaf');
    expect([...emphasis.activeNodeIds]).toEqual(['leaf', 'child', 'root']);
    expect(emphasis.activeEdgeIds.has(getGraphEdgeId('root', 'child'))).toBe(true);
    expect(emphasis.activeEdgeIds.has(getGraphEdgeId('child', 'leaf'))).toBe(true);
  });

  it('builds only visible parent-to-child edges', () => {
    const nodes = [
      { id: 'root', parentId: null, question: '根问题' },
      { id: 'child', parentId: 'root', question: '分支问题' },
      { id: 'leaf', parentId: 'child', question: '叶子问题' },
    ] as LearningNode[];

    const edges = buildGraphElements(nodes).filter(
      (element) => typeof element.data.source === 'string'
    );
    expect(edges.map(({ data }) => ({ source: data.source, target: data.target }))).toEqual([
      { source: 'root', target: 'child' },
      { source: 'child', target: 'leaf' },
    ]);
    expect(edges.some(({ data }) => data.target === 'root')).toBe(false);

    const elementsWithHiddenParent = buildGraphElements([nodes[0], nodes[2]]);
    expect(
      elementsWithHiddenParent.some((element) => typeof element.data.source === 'string')
    ).toBe(false);
  });

  it('keeps positions finite and unique for a 50-node session', () => {
    const nodes = Array.from({ length: 50 }, (_, index) => ({
      id: `node-${index}`,
      parentId: index === 0 ? null : `node-${Math.floor((index - 1) / 3)}`,
    })) as LearningNode[];

    const positions = getCompactNodePositions(nodes);
    const coordinateKeys = Object.values(positions).map(
      (position) => `${position.x.toFixed(3)}:${position.y.toFixed(3)}`
    );

    expect(Object.keys(positions)).toHaveLength(50);
    expect(new Set(coordinateKeys).size).toBe(50);
    expect(
      Object.values(positions).every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))
    ).toBe(true);
  });

  it('exposes detail-first, collapsed graph, and focus layout states', () => {
    const { container, rerender } = render(
      <MainLayout
        detailFirst
        graphCollapsed
        leftSidebar={<div>左侧会话</div>}
        rightSidebar={<div>图谱导航</div>}
      >
        <div>节点详情</div>
      </MainLayout>
    );

    const layout = container.querySelector('.main-layout');
    expect(layout?.classList.contains('detail-first')).toBe(true);
    expect(layout?.classList.contains('graph-collapsed')).toBe(true);

    rerender(
      <MainLayout detailFirst focusMode>
        <div>节点详情</div>
      </MainLayout>
    );
    expect(layout?.classList.contains('focus-mode')).toBe(true);
  });

  it('keeps graph navigation controls functional in the compact rail', async () => {
    const user = userEvent.setup();
    const onCollapse = vi.fn();

    render(
      <GraphNavigator
        nodes={[]}
        selectedNodeId={null}
        onNodeSelect={vi.fn()}
        onCollapse={onCollapse}
      />
    );

    await user.click(screen.getByRole('button', { name: '收起图谱' }));
    expect(onCollapse).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: '查看图例' }));
    expect(screen.getByText('节点状态')).not.toBeNull();
    expect(screen.getByText('箭头由父节点指向子节点；问题类型在悬停节点时显示。')).not.toBeNull();
    expect(screen.getByRole('button', { name: '隐藏图例' })).not.toBeNull();
    expect(screen.queryByText(/自上而下/)).toBeNull();
  });
});
