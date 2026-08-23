import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LegacyImportPanel from '../components/LegacyImportPanel';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

const invokeMock = vi.mocked(invoke);
const openMock = vi.mocked(open);

const readyPreview = {
  sourceRoot: 'C:/legacy/AI Learning/Sessions',
  fingerprint: 'fnv1a64-ready',
  sessions: [
    {
      sessionId: 'legacy-session',
      title: '旧版会话',
      sourceFolder: '2026-08-18-session',
      nodeCount: 2,
      outputCount: 1,
      status: 'ready',
    },
  ],
  totalNodes: 2,
  readySessionCount: 1,
  alreadyImportedCount: 0,
  canImport: true,
  issues: [],
};

describe('legacy import preview and confirmation', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    openMock.mockReset();
    openMock.mockResolvedValue('C:/legacy');
  });

  it('requires a successful preview before backing up and importing', async () => {
    const user = userEvent.setup();
    const onImported = vi.fn();
    invokeMock
      .mockResolvedValueOnce(readyPreview)
      .mockResolvedValueOnce({
        importedSessionIds: ['legacy-session'],
        skippedSessionIds: [],
        importedNodeCount: 2,
        backupPath: '.learnbranch-import-backups/verified',
      })
      .mockResolvedValueOnce({
        ...readyPreview,
        sessions: [{ ...readyPreview.sessions[0], status: 'alreadyImported' }],
        readySessionCount: 0,
        alreadyImportedCount: 1,
      });

    render(<LegacyImportPanel onImported={onImported} />);
    expect(screen.queryByRole('button', { name: /备份并导入/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: '选择目录并扫描' }));
    expect(await screen.findByText('旧版会话')).not.toBeNull();
    expect(screen.getByText('2 节点 · 1 输出')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: '备份并导入 1 个会话' }));
    expect(await screen.findByText(/已导入 1 个会话、2 个节点/)).not.toBeNull();
    expect(screen.getByText(/均已导入，无需重复写入/)).not.toBeNull();
    expect(onImported).toHaveBeenCalledOnce();
    expect(invokeMock).toHaveBeenNthCalledWith(2, 'import_legacy_sessions', {
      sourcePath: 'C:/legacy',
      expectedFingerprint: 'fnv1a64-ready',
    });
  });

  it('shows validation issues and keeps import disabled', async () => {
    const user = userEvent.setup();
    invokeMock.mockResolvedValue({
      ...readyPreview,
      canImport: false,
      issues: [
        {
          severity: 'error',
          code: 'unsupported_schema_version',
          message: 'session schema version 2 is not supported',
          relativePath: 'broken/session.md',
        },
      ],
    });

    render(<LegacyImportPanel />);
    await user.click(screen.getByRole('button', { name: '选择目录并扫描' }));
    expect(await screen.findByText('unsupported_schema_version')).not.toBeNull();
    expect(
      (screen.getByRole('button', { name: '备份并导入 1 个会话' }) as HTMLButtonElement).disabled
    ).toBe(true);
  });
});
