import { beforeEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { createBranch, createLearningSession, retryBranch } from '../services/ai';
import { getConfig, setTheme } from '../services/config';
import { exportSessionCanvas, importLegacySessions, scanLegacyImport } from '../services/data';
import {
  deleteNodeSubtree,
  exportBranchNote,
  loadAnswerDraft,
  updateNodeContent,
} from '../services/nodes';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const invokeMock = vi.mocked(invoke);

const session = {
  schemaVersion: 1 as const,
  id: 'session-1',
  title: 'Session',
  rootNodeId: 'node-1',
  createdAt: '2026-08-16T00:00:00Z',
  updatedAt: '2026-08-16T00:00:00Z',
  status: 'active' as const,
};

const node = {
  schemaVersion: 1 as const,
  id: 'node-1',
  sessionId: 'session-1',
  parentId: null,
  question: 'Question?',
  answerMarkdown: 'Answer',
  questionType: 'root' as const,
  learningStatus: 'exploring' as const,
  generationStatus: 'ready' as const,
  createdAt: '2026-08-16T00:00:00Z',
  updatedAt: '2026-08-16T00:00:00Z',
  model: 'deepseek-chat',
  thinkingEnabled: false,
  requestId: 'request-1',
  attemptCount: 1,
};

describe('Tauri IPC contracts', () => {
  beforeEach(() => invokeMock.mockReset());

  it('creates a session through one complete backend command', async () => {
    invokeMock.mockResolvedValue({
      session,
      nodeId: node.id,
      requestId: 'request-1',
      generationError: null,
    });

    await createLearningSession({
      title: 'Session',
      description: '',
      question: 'Question?',
      model: 'deepseek-chat',
      thinkingEnabled: false,
    });

    expect(invokeMock).toHaveBeenCalledWith('create_learning_session', {
      request: expect.objectContaining({ title: 'Session', question: 'Question?' }),
      owner: 'learnbranch-frontend',
    });
  });

  it('sends idempotency data but never sends an API key', async () => {
    invokeMock.mockResolvedValue({ nodeId: 'node-2', requestId: 'request-2' });
    await createBranch({
      parentNodeId: 'node-1',
      question: 'Follow up?',
      questionDescription: 'Explain this follow-up question in detail.',
      questionType: 'deepening',
      model: 'deepseek-chat',
      requestId: 'request-2',
      thinkingEnabled: false,
    });

    const [, parameters] = invokeMock.mock.calls[0];
    expect(parameters).toEqual(expect.objectContaining({ owner: 'learnbranch-frontend' }));
    expect(JSON.stringify(parameters)).not.toContain('apiKey');
    expect(JSON.stringify(parameters)).toContain('request-2');
  });

  it('retries by node ID without exposing credentials', async () => {
    invokeMock.mockResolvedValue(node);
    await retryBranch('node-1');
    expect(invokeMock).toHaveBeenCalledWith('retry_branch', {
      nodeId: 'node-1',
      owner: 'learnbranch-frontend',
    });
  });

  it('accepts only the public config projection', async () => {
    invokeMock.mockResolvedValue({
      vaultPath: 'C:/vault',
      apiKeyConfigured: true,
      theme: 'dark',
      lastOpenedSession: null,
    });
    const config = await getConfig();
    expect(config.apiKeyConfigured).toBe(true);
    expect(config).not.toHaveProperty('deepseekApiKey');
  });

  it('persists only a validated public theme value', async () => {
    invokeMock.mockResolvedValue(undefined);
    await setTheme('watercolor');
    expect(invokeMock).toHaveBeenCalledWith('set_theme', { theme: 'watercolor' });
  });

  it('loads an app-local answer draft without sending note content', async () => {
    invokeMock.mockResolvedValue({
      nodeId: node.id,
      requestId: node.requestId,
      answerMarkdown: 'AI draft',
      generatedAt: '2026-08-16T00:00:00Z',
      nodeUpdatedAt: node.updatedAt,
    });

    await loadAnswerDraft(node.id);
    expect(invokeMock).toHaveBeenCalledWith('load_answer_draft', { nodeId: node.id });
  });

  it('sends the opened node snapshot when committing edited content', async () => {
    invokeMock.mockResolvedValue({ ...node, answerMarkdown: 'Reviewed answer' });

    await updateNodeContent(node, 'Question?', 'Reviewed answer');
    expect(invokeMock).toHaveBeenCalledWith('update_node_content', {
      nodeId: node.id,
      question: 'Question?',
      answerMarkdown: 'Reviewed answer',
      expectedQuestion: node.question,
      expectedAnswerMarkdown: node.answerMarkdown,
      expectedUpdatedAt: node.updatedAt,
      owner: 'learnbranch-frontend',
    });
  });

  it('passes a human-readable filename when the user chooses one', async () => {
    invokeMock.mockResolvedValue({ ...node, noteFileName: '异步编程.md' });

    await updateNodeContent(node, node.question, node.answerMarkdown, '异步编程.md');
    expect(invokeMock).toHaveBeenCalledWith(
      'update_node_content',
      expect.objectContaining({ fileName: '异步编程.md' })
    );
  });

  it('exports the selected subtree as one branch note', async () => {
    invokeMock.mockResolvedValue({
      relativePath: 'outputs/branches/异步编程-分支笔记.md',
      nodeCount: 4,
    });

    const result = await exportBranchNote(node.id, '异步编程-分支笔记');
    expect(result.nodeCount).toBe(4);
    expect(invokeMock).toHaveBeenCalledWith('export_branch_note', {
      nodeId: node.id,
      fileName: '异步编程-分支笔记',
      owner: 'learnbranch-frontend',
    });
  });

  it('deletes a branch through the recoverable subtree command', async () => {
    invokeMock.mockResolvedValue({
      deletedNodeIds: ['node-2'],
      trashPath: '.learnbranch-trash/recovery',
    });

    await deleteNodeSubtree('node-2');
    expect(invokeMock).toHaveBeenCalledWith('delete_node_subtree', {
      nodeId: 'node-2',
      owner: 'learnbranch-frontend',
    });
  });

  it('exports a versioned JSON Canvas through the session command', async () => {
    invokeMock.mockResolvedValue({
      canvasPath: 'outputs/canvas/learning-map-20260818-123045.canvas',
      learningNodeCount: 2,
      canvasNodeCount: 2,
      edgeCount: 1,
      includesSummary: false,
      session: {
        ...session,
        latestCanvasPath: 'outputs/canvas/learning-map-20260818-123045.canvas',
      },
    });

    const result = await exportSessionCanvas(session.id);
    expect(result.edgeCount).toBe(1);
    expect(invokeMock).toHaveBeenCalledWith('export_session_canvas', {
      sessionId: session.id,
      owner: 'learnbranch-frontend',
    });
  });

  it('previews and imports legacy data with the preview fingerprint', async () => {
    invokeMock.mockResolvedValueOnce({
      sourceRoot: 'C:/legacy/AI Learning/Sessions',
      fingerprint: 'fnv1a64-test',
      sessions: [],
      totalNodes: 0,
      readySessionCount: 0,
      alreadyImportedCount: 0,
      canImport: false,
      issues: [],
    });
    const preview = await scanLegacyImport('C:/legacy');
    expect(preview.fingerprint).toBe('fnv1a64-test');
    expect(invokeMock).toHaveBeenLastCalledWith('scan_legacy_import', {
      sourcePath: 'C:/legacy',
    });

    invokeMock.mockResolvedValueOnce({
      importedSessionIds: ['session-legacy'],
      skippedSessionIds: [],
      importedNodeCount: 3,
      backupPath: '.learnbranch-import-backups/backup',
    });
    await importLegacySessions('C:/legacy', preview.fingerprint);
    expect(invokeMock).toHaveBeenLastCalledWith('import_legacy_sessions', {
      sourcePath: 'C:/legacy',
      expectedFingerprint: 'fnv1a64-test',
    });
  });
});
