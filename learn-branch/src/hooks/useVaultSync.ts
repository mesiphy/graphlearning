import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useNodeStore } from '../stores/nodeStore';
import { useSessionStore } from '../stores/sessionStore';

interface FileChangeEvent {
  path: string;
  eventType: 'created' | 'modified' | 'removed';
}

export function useVaultSync(vaultPath: string, sessionId?: string) {
  const [syncError, setSyncError] = useState<string | null>(null);
  const loadSessions = useSessionStore((state) => state.loadSessions);
  const loadNodes = useNodeStore((state) => state.loadNodes);

  useEffect(() => {
    if (!vaultPath) return;

    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unlisten: (() => void) | undefined;

    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const tasks: Promise<void>[] = [loadSessions()];
        if (sessionId) tasks.push(loadNodes(sessionId));
        void Promise.all(tasks).catch((cause) => {
          if (!disposed) setSyncError(cause instanceof Error ? cause.message : String(cause));
        });
      }, 200);
    };

    void listen<FileChangeEvent>('file-changed', () => refresh())
      .then((stopListening) => {
        if (disposed) {
          stopListening();
          return;
        }
        unlisten = stopListening;
        return invoke('start_vault_watch');
      })
      .catch((cause) => {
        if (!disposed) setSyncError(cause instanceof Error ? cause.message : String(cause));
      });

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      unlisten?.();
      void invoke('stop_vault_watch');
    };
  }, [loadNodes, loadSessions, sessionId, vaultPath]);

  return syncError;
}
