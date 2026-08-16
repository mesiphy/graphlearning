import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { invoke } from '@tauri-apps/api/core';
import { LearningSession, validateSession } from '../types';

interface SessionState {
  sessions: LearningSession[];
  currentSessionId: string | null;
  loading: boolean;
  error: string | null;

  // Actions
  loadSessions: () => Promise<void>;
  selectSession: (id: string) => void;
  addSession: (session: LearningSession) => void;
  updateSession: (id: string, updates: Partial<LearningSession>) => void;
  removeSession: (id: string) => void;
  clearError: () => void;
}

export const useSessionStore = create<SessionState>()(
  immer((set) => ({
    sessions: [],
    currentSessionId: null,
    loading: false,
    error: null,

    loadSessions: async () => {
      set((state) => {
        state.loading = true;
        state.error = null;
      });

      try {
        const response = await invoke<unknown[]>('scan_sessions');
        const sessions = response.map(validateSession);
        set((state) => {
          state.sessions = sessions;
          state.loading = false;
        });
      } catch (err) {
        set((state) => {
          state.error = err instanceof Error ? err.message : 'Failed to load sessions';
          state.loading = false;
        });
      }
    },

    selectSession: (id: string) => {
      set((state) => {
        state.currentSessionId = id;
      });
    },

    addSession: (session: LearningSession) => {
      set((state) => {
        state.sessions.push(session);
      });
    },

    updateSession: (id: string, updates: Partial<LearningSession>) => {
      set((state) => {
        const index = state.sessions.findIndex((s) => s.id === id);
        if (index !== -1) {
          state.sessions[index] = { ...state.sessions[index], ...updates };
        }
      });
    },

    removeSession: (id: string) => {
      set((state) => {
        state.sessions = state.sessions.filter((s) => s.id !== id);
        if (state.currentSessionId === id) {
          state.currentSessionId = null;
        }
      });
    },

    clearError: () => {
      set((state) => {
        state.error = null;
      });
    },
  }))
);
