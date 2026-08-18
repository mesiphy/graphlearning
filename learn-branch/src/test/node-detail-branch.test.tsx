import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { invoke } from '@tauri-apps/api/core';
import NodeDetailPanel from '../components/NodeDetailPanel';
import { createChildNode } from '../services/ai';
import { exportBranchNote, loadAnswerDraft } from '../services/nodes';
import { useNodeStore } from '../stores/nodeStore';
import { useSessionStore } from '../stores/sessionStore';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('../services/ai', () => ({
  createChildNode: vi.fn(),
  updateNodeStatus: vi.fn(),
  retryBranch: vi.fn(),
}));
vi.mock('../services/nodes', () => ({
  loadAnswerDraft: vi.fn(),
  updateNodeContent: vi.fn(),
  deleteNodeSubtree: vi.fn(),
  exportBranchNote: vi.fn(),
}));

const invokeMock = vi.mocked(invoke);
const createChildNodeMock = vi.mocked(createChildNode);
const loadAnswerDraftMock = vi.mocked(loadAnswerDraft);
const exportBranchNoteMock = vi.mocked(exportBranchNote);

const rootNode = {
  schemaVersion: 1 as const,
  id: 'root-node',
  sessionId: 'session-1',
  parentId: null,
  question: '根问题',
  answerMarkdown: '根回答',
  questionType: 'root' as const,
  learningStatus: 'exploring' as const,
  generationStatus: 'ready' as const,
  createdAt: '2026-08-16T00:00:00Z',
  updatedAt: '2026-08-16T00:00:00Z',
  model: 'deepseek-chat',
  thinkingEnabled: false,
  attemptCount: 1,
};

describe('NodeDetailPanel branch flow', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    createChildNodeMock.mockReset();
    loadAnswerDraftMock.mockReset();
    exportBranchNoteMock.mockReset();
    loadAnswerDraftMock.mockResolvedValue(null);
    useNodeStore.getState().clearNodes();
    useNodeStore.setState({ nodes: [rootNode], selectedNodeId: rootNode.id, error: null });
    useSessionStore.setState({ currentSessionId: rootNode.sessionId });
  });

  it('reaches createChildNode and reloads nodes after submission', async () => {
    const user = userEvent.setup();
    createChildNodeMock.mockResolvedValue({ nodeId: 'child-node', requestId: 'request-1' });
    invokeMock.mockResolvedValue({ [rootNode.id]: rootNode });

    render(<NodeDetailPanel />);

    await user.click(screen.getByRole('button', { name: /创建分支/ }));
    expect(screen.queryByRole('dialog')).not.toBeNull();

    await user.type(screen.getByLabelText('问题（节点名称） *'), '继续学习');
    await user.type(screen.getByLabelText('问题描述（发送给 AI） *'), '从根节点继续学习');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '创建分支' }));

    await waitFor(() => {
      expect(createChildNodeMock).toHaveBeenCalledWith(
        rootNode.id,
        '继续学习',
        '从根节点继续学习',
        'deepening',
        'deepseek-chat',
        { thinkingEnabled: false }
      );
    });
    expect(invokeMock).toHaveBeenCalledWith('load_nodes', { sessionId: rootNode.sessionId });
    expect(useNodeStore.getState().isGenerating(rootNode.id)).toBe(false);
  });

  it('exports the current subtree into one Obsidian note', async () => {
    const user = userEvent.setup();
    exportBranchNoteMock.mockResolvedValue({
      relativePath: 'outputs/branches/根问题-分支笔记.md',
      nodeCount: 1,
    });

    render(<NodeDetailPanel />);
    await user.click(screen.getByRole('button', { name: '导出整支' }));
    await user.type(screen.getByLabelText('文件名称（可选）'), '根问题汇总');
    await user.click(screen.getByRole('button', { name: '创建分支笔记' }));

    await waitFor(() =>
      expect(exportBranchNoteMock).toHaveBeenCalledWith(rootNode.id, '根问题汇总')
    );
    expect(await screen.findByText(/outputs\/branches\/根问题-分支笔记\.md/)).not.toBeNull();
  });
});
