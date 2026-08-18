import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { invoke } from '@tauri-apps/api/core';
import NodeDetailPanel from '../components/NodeDetailPanel';
import { deleteNodeSubtree, loadAnswerDraft, updateNodeContent } from '../services/nodes';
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
const loadAnswerDraftMock = vi.mocked(loadAnswerDraft);
const updateNodeContentMock = vi.mocked(updateNodeContent);
const deleteNodeSubtreeMock = vi.mocked(deleteNodeSubtree);

const rootNode = {
  schemaVersion: 1 as const,
  id: 'root-node',
  sessionId: 'session-1',
  parentId: null,
  question: '根问题',
  answerMarkdown: '已确认回答',
  questionType: 'root' as const,
  learningStatus: 'exploring' as const,
  generationStatus: 'ready' as const,
  createdAt: '2026-08-16T00:00:00Z',
  updatedAt: '2026-08-16T00:00:01Z',
  model: 'deepseek-chat',
  thinkingEnabled: false,
  requestId: 'request-root',
  attemptCount: 1,
};

const childNode = {
  ...rootNode,
  id: 'child-node',
  parentId: rootNode.id,
  question: '分支问题',
  answerMarkdown: '分支回答',
  questionType: 'deepening' as const,
  requestId: 'request-child',
};

const grandchildNode = {
  ...childNode,
  id: 'grandchild-node',
  parentId: childNode.id,
  question: '更深问题',
  requestId: 'request-grandchild',
};

describe('node review, editing, and deletion', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    loadAnswerDraftMock.mockReset();
    updateNodeContentMock.mockReset();
    deleteNodeSubtreeMock.mockReset();
    loadAnswerDraftMock.mockResolvedValue(null);
    useNodeStore.getState().clearNodes();
    useSessionStore.setState({ currentSessionId: rootNode.sessionId });
  });

  it('opens a wide reading view for a long answer', async () => {
    const user = userEvent.setup();
    const longNode = { ...rootNode, answerMarkdown: '长回答段落。'.repeat(120) };
    useNodeStore.setState({ nodes: [longNode], selectedNodeId: longNode.id });

    const { container } = render(<NodeDetailPanel />);
    await screen.findByText('长回答段落。'.repeat(120));
    await user.click(screen.getAllByRole('button', { name: '展开阅读' })[0]);

    expect(container.querySelector('.node-detail-panel')?.classList.contains('expanded')).toBe(
      true
    );
    expect(screen.getByRole('button', { name: '退出展开阅读' }).getAttribute('aria-pressed')).toBe(
      'true'
    );
  });

  it('reviews an app-local AI draft before writing the edited answer to Obsidian', async () => {
    const user = userEvent.setup();
    const pendingNode = { ...rootNode, answerMarkdown: '' };
    const draft = {
      nodeId: pendingNode.id,
      requestId: pendingNode.requestId,
      answerMarkdown: '# AI 初稿\n\n需要人工修改',
      generatedAt: '2026-08-16T00:00:00Z',
      nodeUpdatedAt: pendingNode.updatedAt,
    };
    const savedNode = { ...pendingNode, answerMarkdown: '# 人工确认稿' };
    loadAnswerDraftMock.mockResolvedValue(draft);
    updateNodeContentMock.mockResolvedValue(savedNode);
    invokeMock.mockResolvedValue({ [savedNode.id]: savedNode });
    useNodeStore.setState({ nodes: [pendingNode], selectedNodeId: pendingNode.id });

    const { container } = render(<NodeDetailPanel />);
    expect(await screen.findByText('这是 AI 初版草稿')).not.toBeNull();
    const metadataSummary = screen.getByText('节点元数据');
    const questionLabel = screen.getByText('问题', { selector: 'h3' });
    expect(
      metadataSummary.compareDocumentPosition(questionLabel) & Node.DOCUMENT_POSITION_FOLLOWING
    ).not.toBe(0);
    expect(screen.getByText(/更新于/)).not.toBeNull();
    expect(screen.getByRole('button', { name: '展开阅读' })).not.toBeNull();
    expect(screen.queryByRole('button', { name: '审核并编辑' })).toBeNull();
    await user.click(screen.getByRole('button', { name: '编辑或保存' }));

    const answerEditor = screen.getByLabelText('Markdown 回答');
    const fileNameEditor = screen.getByLabelText('保存文件名称（可选）');
    expect((answerEditor as HTMLTextAreaElement).value).toBe(draft.answerMarkdown);
    expect(screen.queryByLabelText('问题')).toBeNull();
    const sharedScroller = container.ownerDocument.querySelector('.node-answer-editor-scroll');
    expect(sharedScroller?.contains(answerEditor)).toBe(true);
    expect(sharedScroller?.contains(screen.getByText('实时预览'))).toBe(true);
    await user.clear(answerEditor);
    await user.type(answerEditor, '# 人工确认稿');
    await user.type(fileNameEditor, '同步与异步核心区别.md');
    await user.click(screen.getByRole('button', { name: '保存到 Obsidian' }));

    await waitFor(() => {
      expect(updateNodeContentMock).toHaveBeenCalledWith(
        pendingNode,
        pendingNode.question,
        '# 人工确认稿',
        '同步与异步核心区别.md'
      );
    });
    expect(invokeMock).toHaveBeenCalledWith('load_nodes', { sessionId: pendingNode.sessionId });
  });

  it('confirms and deletes the selected branch together with descendants', async () => {
    const user = userEvent.setup();
    loadAnswerDraftMock.mockResolvedValue(null);
    deleteNodeSubtreeMock.mockResolvedValue({
      deletedNodeIds: [childNode.id, grandchildNode.id],
      trashPath: '.learnbranch-trash/recovery',
    });
    invokeMock.mockResolvedValue({ [rootNode.id]: rootNode });
    useNodeStore.setState({
      nodes: [rootNode, childNode, grandchildNode],
      selectedNodeId: childNode.id,
    });

    render(<NodeDetailPanel />);
    await screen.findByText(childNode.answerMarkdown);
    await user.click(screen.getByRole('button', { name: '删除分支' }));

    expect(screen.getByRole('alertdialog').textContent).toContain('当前节点及 1 个后代节点');
    await user.click(screen.getByRole('button', { name: '删除 2 个节点' }));

    await waitFor(() => expect(deleteNodeSubtreeMock).toHaveBeenCalledWith(childNode.id));
    expect(invokeMock).toHaveBeenCalledWith('load_nodes', { sessionId: childNode.sessionId });
    expect(useNodeStore.getState().selectedNodeId).toBe(rootNode.id);
  });
});
