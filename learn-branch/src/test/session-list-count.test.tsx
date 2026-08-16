import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/core';
import SessionList from '../components/SessionList';
import { useNodeStore } from '../stores/nodeStore';
import { useSessionStore } from '../stores/sessionStore';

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
const rootNode = {
  schemaVersion: 1 as const,
  id: 'node-1',
  sessionId: session.id,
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
  attemptCount: 1,
};

describe('SessionList node counts', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    useNodeStore.getState().clearNodes();
    useNodeStore.setState({ nodes: [rootNode], selectedNodeId: rootNode.id });
    useSessionStore.setState({ sessions: [session], loading: false, error: null });
    invokeMock.mockImplementation(async (command) => {
      if (command === 'scan_sessions') return [session];
      if (command === 'count_nodes') return useNodeStore.getState().nodes.length;
      throw new Error(`Unexpected command: ${command}`);
    });
  });

  it('refreshes the visible session count after a branch is added', async () => {
    render(
      <MemoryRouter>
        <SessionList />
      </MemoryRouter>
    );

    expect(await screen.findByText('1 nodes')).not.toBeNull();

    act(() => {
      useNodeStore.getState().addNode({
        ...rootNode,
        id: 'node-2',
        parentId: rootNode.id,
        questionType: 'deepening',
      });
    });

    expect(await screen.findByText('2 nodes')).not.toBeNull();
  });
});
