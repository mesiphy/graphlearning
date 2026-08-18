import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import GraphNavigator from '../components/GraphNavigator';
import { getCompactNodePositions } from '../components/GraphCanvas';
import MainLayout from '../layouts/MainLayout';
import type { LearningNode } from '../types';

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
  it('places compact graph nodes in vertical depth levels', () => {
    const nodes = [
      { id: 'root', parentId: null },
      { id: 'child', parentId: 'root' },
      { id: 'left', parentId: 'child' },
      { id: 'right', parentId: 'child' },
    ] as LearningNode[];

    const positions = getCompactNodePositions(nodes);
    expect(positions.root).toEqual({ x: 0, y: 0 });
    expect(positions.child.y).toBeGreaterThan(positions.root.y);
    expect(positions.left.y).toBe(positions.right.y);
    expect(positions.left.x).toBeLessThan(positions.right.x);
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
    expect(screen.getByText('问题类型')).not.toBeNull();
    expect(screen.getByRole('button', { name: '隐藏图例' })).not.toBeNull();
    expect(screen.getByText('自上而下')).not.toBeNull();
  });
});
