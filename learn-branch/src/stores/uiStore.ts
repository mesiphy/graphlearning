import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { LearningStatus } from '../types';

interface UIState {
  sidebarCollapsed: boolean;
  detailPanelCollapsed: boolean;
  statusFilter: LearningStatus[];
  searchQuery: string;

  // Actions
  toggleSidebar: () => void;
  toggleDetailPanel: () => void;
  setStatusFilter: (statuses: LearningStatus[]) => void;
  toggleStatusFilter: (status: LearningStatus) => void;
  clearFilters: () => void;
  setSearchQuery: (query: string) => void;
}

export const useUIStore = create<UIState>()(
  immer((set) => ({
    sidebarCollapsed: false,
    detailPanelCollapsed: false,
    statusFilter: [],
    searchQuery: '',

    toggleSidebar: () => {
      set((state) => {
        state.sidebarCollapsed = !state.sidebarCollapsed;
      });
    },

    toggleDetailPanel: () => {
      set((state) => {
        state.detailPanelCollapsed = !state.detailPanelCollapsed;
      });
    },

    setStatusFilter: (statuses: LearningStatus[]) => {
      set((state) => {
        state.statusFilter = statuses;
      });
    },

    toggleStatusFilter: (status: LearningStatus) => {
      set((state) => {
        if (state.statusFilter.includes(status)) {
          state.statusFilter = state.statusFilter.filter((s) => s !== status);
        } else {
          state.statusFilter.push(status);
        }
      });
    },

    clearFilters: () => {
      set((state) => {
        state.statusFilter = [];
        state.searchQuery = '';
      });
    },

    setSearchQuery: (query: string) => {
      set((state) => {
        state.searchQuery = query;
      });
    },
  }))
);
