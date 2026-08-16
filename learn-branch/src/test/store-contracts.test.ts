import { beforeEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { useNodeStore } from '../stores/nodeStore';
import { useSessionStore } from '../stores/sessionStore';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const invokeMock = vi.mocked(invoke);
const node = {
  schemaVersion: 1,
  id: 'node-1',
  sessionId: 'session-1',
  parentId: null,
  question: 'Question?',
  answerMarkdown: 'Answer',
  questionType: 'root',
  learningStatus: 'exploring',
  generationStatus: 'ready',
  createdAt: '2026-08-16T00:00:00Z',
  updatedAt: '2026-08-16T00:00:00Z',
  model: 'deepseek-chat',
  thinkingEnabled: false,
  attemptCount: 1,
};
const session = {
  schemaVersion: 1,
  id: 'session-1',
  title: 'Session',
  rootNodeId: 'node-1',
  createdAt: '2026-08-16T00:00:00Z',
  updatedAt: '2026-08-16T00:00:00Z',
  status: 'active',
};

describe('Zustand IPC adapters', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    useNodeStore.getState().clearNodes();
    useSessionStore.setState({ sessions: [], currentSessionId: null, error: null });
  });

  it('adapts the backend node map returned by load_nodes', async () => {
    invokeMock.mockResolvedValue({ 'node-1': node });
    await useNodeStore.getState().loadNodes('session-1');

    expect(invokeMock).toHaveBeenCalledWith('load_nodes', { sessionId: 'session-1' });
    expect(useNodeStore.getState().nodes).toHaveLength(1);
  });

  it('validates session records returned by scan_sessions', async () => {
    invokeMock.mockResolvedValue([session]);
    await useSessionStore.getState().loadSessions();
    expect(useSessionStore.getState().sessions[0]?.id).toBe('session-1');
  });

  it('rejects malformed node payloads instead of poisoning UI state', async () => {
    invokeMock.mockResolvedValue({ broken: { id: 'broken' } });
    await useNodeStore.getState().loadNodes('session-1');
    expect(useNodeStore.getState().nodes).toHaveLength(0);
    expect(useNodeStore.getState().error).toBeTruthy();
  });

  it('tracks generation state without throwing on Set updates', () => {
    expect(() => useNodeStore.getState().setGenerating('node-1', true)).not.toThrow();
    expect(useNodeStore.getState().isGenerating('node-1')).toBe(true);

    expect(() => useNodeStore.getState().setGenerating('node-1', false)).not.toThrow();
    expect(useNodeStore.getState().isGenerating('node-1')).toBe(false);
  });
});
