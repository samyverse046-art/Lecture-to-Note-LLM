import { create } from 'zustand';
import { HistoryItem, Session, SessionSettings } from '@lecture-to-note/shared';
import { api } from '../services/api';

interface AppState {
  sidebarOpen: boolean;
  theme: 'light' | 'dark';
  history: HistoryItem[];
  currentSession: Session | null;
  loadingHistory: boolean;
  loadingSession: boolean;
  error: string | null;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setError: (error: string | null) => void;
  loadHistory: (search?: string) => Promise<void>;
  loadSession: (id: string) => Promise<void>;
  clearSession: () => void;
  setSession: (session: Session | null) => void;
  updateLocalNotes: (notes: string) => void;
  saveNotes: () => Promise<void>;
  updateSettings: (settings: Partial<SessionSettings>) => Promise<void>;
}

function applyTheme(theme: 'light' | 'dark') {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  localStorage.setItem('ltn-theme', theme);
}

const initialTheme =
  (localStorage.getItem('ltn-theme') as 'light' | 'dark' | null) ||
  (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
applyTheme(initialTheme);

export const useAppStore = create<AppState>((set, get) => ({
  sidebarOpen: true,
  theme: initialTheme,
  history: [],
  currentSession: null,
  loadingHistory: false,
  loadingSession: false,
  error: null,

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set({ sidebarOpen: !get().sidebarOpen }),
  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next = get().theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    set({ theme: next });
  },
  setError: (error) => set({ error }),

  loadHistory: async (search) => {
    set({ loadingHistory: true });
    try {
      const { items } = await api.history({ search, sort: 'updated' });
      set({ history: items, loadingHistory: false });
    } catch (e) {
      set({
        loadingHistory: false,
        error: e instanceof Error ? e.message : 'Failed to load history',
      });
    }
  },

  loadSession: async (id) => {
    set({ loadingSession: true, error: null });
    try {
      const session = await api.getSession(id);
      set({ currentSession: session, loadingSession: false });
    } catch (e) {
      set({
        loadingSession: false,
        error: e instanceof Error ? e.message : 'Failed to load session',
      });
    }
  },

  clearSession: () => set({ currentSession: null }),
  setSession: (session) => set({ currentSession: session }),
  updateLocalNotes: (notes) => {
    const session = get().currentSession;
    if (!session) return;
    set({ currentSession: { ...session, notes } });
  },

  saveNotes: async () => {
    const session = get().currentSession;
    if (!session) return;
    const updated = await api.updateSession(session.id, { notes: session.notes });
    set({ currentSession: updated });
  },

  updateSettings: async (settings) => {
    const session = get().currentSession;
    if (!session) return;
    const updated = await api.updateSession(session.id, { settings });
    set({ currentSession: updated });
  },
}));
