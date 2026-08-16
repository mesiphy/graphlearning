import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { invoke } from '@tauri-apps/api/core';
import { LearningNode, validateNode } from '../types';

interface NodeState {
  nodes: LearningNode[];
  selectedNodeId: string | null;
  loading: boolean;
  error: string | null;
  generatingNodeIds: Set<string>; // Track nodes currently being generated (P3-06)

  // Actions
  loadNodes: (sessionId: string) => Promise<void>;
  selectNode: (id: string | null) => void;
  addNode: (node: LearningNode) => void;
  updateNode: (id: string, updates: Partial<LearningNode>) => void;
  removeNode: (id: string) => void;
  clearNodes: () => void;
  clearError: () => void;
  getAncestorPath: (nodeId: string) => LearningNode[];
  setGenerating: (nodeId: string, isGenerating: boolean) => void;
  isGenerating: (nodeId: string) => boolean;
}

export const useNodeStore = create<NodeState>()(
  immer((set, get) => ({
    nodes: [],
    selectedNodeId: null,
    loading: false,
    error: null,
    generatingNodeIds: new Set<string>(),

    loadNodes: async (sessionId: string) => {
      set((state) => {
        state.loading = true;
        state.error = null;
      });

      try {
        const nodesById = await invoke<Record<string, unknown>>('load_nodes', { sessionId });
        const nodes = Object.values(nodesById).map(validateNode);
        set((state) => {
          state.nodes = nodes;
          state.loading = false;
        });
      } catch (err) {
        set((state) => {
          state.error = err instanceof Error ? err.message : 'Failed to load nodes';
          state.loading = false;
        });
      }
    },

    selectNode: (id: string | null) => {
      set((state) => {
        state.selectedNodeId = id;
      });
    },

    addNode: (node: LearningNode) => {
      set((state) => {
        state.nodes.push(node);
      });
    },

    updateNode: (id: string, updates: Partial<LearningNode>) => {
      set((state) => {
        const index = state.nodes.findIndex((n) => n.id === id);
        if (index !== -1) {
          state.nodes[index] = { ...state.nodes[index], ...updates };
        }
      });
    },

    removeNode: (id: string) => {
      set((state) => {
        state.nodes = state.nodes.filter((n) => n.id !== id);
        if (state.selectedNodeId === id) {
          state.selectedNodeId = null;
        }
      });
    },

    clearNodes: () => {
      set({
        nodes: [],
        selectedNodeId: null,
        generatingNodeIds: new Set<string>(),
      });
    },

    clearError: () => {
      set((state) => {
        state.error = null;
      });
    },

    getAncestorPath: (nodeId: string) => {
      const { nodes } = get();
      const path: LearningNode[] = [];
      let currentId: string | null = nodeId;

      while (currentId) {
        const node = nodes.find((n) => n.id === currentId);
        if (!node) break;
        path.unshift(node);
        currentId = node.parentId;
      }

      return path;
    },

    setGenerating: (nodeId: string, isGenerating: boolean) => {
      // Replace the Set outside Immer's draft proxy. Vite can pre-bundle the
      // middleware and Immer as separate module instances, so relying on the
      // global MapSet plugin is not robust in the rendered application.
      const generatingNodeIds = new Set(get().generatingNodeIds);
      if (isGenerating) {
        generatingNodeIds.add(nodeId);
      } else {
        generatingNodeIds.delete(nodeId);
      }
      set({ generatingNodeIds });
    },

    isGenerating: (nodeId: string) => {
      return get().generatingNodeIds.has(nodeId);
    },
  }))
);
