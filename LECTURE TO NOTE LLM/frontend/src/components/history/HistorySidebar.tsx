import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ContentType } from '@lecture-to-note/shared';
import { api } from '../../services/api';
import { useAppStore } from '../../stores/appStore';
import { Badge, Button } from '../ui/Primitives';

function typeLabel(t: ContentType) {
  return t.toUpperCase();
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistorySidebar() {
  const navigate = useNavigate();
  const {
    history,
    loadHistory,
    loadingHistory,
    currentSession,
    loadSession,
    sidebarOpen,
    setSidebarOpen,
  } = useAppStore();
  const [search, setSearch] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    const t = setTimeout(() => loadHistory(search), 250);
    return () => clearTimeout(t);
  }, [search, loadHistory]);

  async function onNewSession() {
    useAppStore.getState().clearSession();
    navigate('/app');
    setSidebarOpen(false);
  }

  async function onNewChat() {
    useAppStore.getState().clearSession();
    const session = await api.createSession('New Chat');
    useAppStore.getState().setSession(session);
    await loadHistory(search);
    navigate(`/app/session/${session.id}`);
    setSidebarOpen(false);
  }

  async function onUpload() {
    useAppStore.getState().clearSession();
    navigate('/app/upload');
    setSidebarOpen(false);
  }

  async function openSession(id: string) {
    await loadSession(id);
    navigate(`/app/session/${id}`);
    setSidebarOpen(false);
  }

  async function rename(id: string) {
    const title = window.prompt('Rename session');
    if (!title?.trim()) return;
    await api.updateSession(id, { title: title.trim() });
    await loadHistory(search);
    if (currentSession?.id === id) await loadSession(id);
    setMenuId(null);
  }

  async function archive(id: string) {
    await api.updateSession(id, { archived: true });
    await loadHistory(search);
    setMenuId(null);
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this session? Notes and chat will be removed.')) return;
    await api.deleteSession(id);
    if (currentSession?.id === id) {
      useAppStore.getState().clearSession();
      navigate('/app');
    }
    await loadHistory(search);
    setMenuId(null);
  }

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-[290px] shrink-0 flex-col overflow-hidden border-r border-ink-200 bg-white pt-14 transition-transform dark:border-ink-700 dark:bg-ink-900 lg:static lg:z-0 lg:h-full lg:translate-x-0 lg:pt-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
      aria-label="Session history"
    >
      <div className="border-b border-ink-100 p-4 dark:border-ink-800">
        <div className="font-display text-base font-semibold">LECTURE TO NOTE</div>
        <p className="mt-1 text-xs text-ink-500">Upload. Understand. Organize. Ask. Learn.</p>
        <div className="mt-4 space-y-2">
          <Button className="w-full" onClick={onUpload}>
            Upload Lecture
          </Button>
          <Button className="w-full" variant="secondary" onClick={() => void onNewChat()}>
            New Chat
          </Button>
          <Button className="w-full" variant="ghost" onClick={onNewSession}>
            Fresh Start
          </Button>
        </div>
        <label className="mt-3 block">
          <span className="sr-only">Search your sessions</span>
          <input
            className="input"
            placeholder="Search your sessions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <div className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-ink-400">
          History
        </div>
        {loadingHistory ? (
          <p className="px-2 text-sm text-ink-500">Loading...</p>
        ) : history.length === 0 ? (
          <p className="px-2 text-sm text-ink-500">No sessions yet. Upload a lecture to begin.</p>
        ) : (
          <ul className="space-y-1">
            {history.map((item) => {
              const active = currentSession?.id === item.id;
              return (
                <li key={item.id} className="relative">
                  <button
                    onClick={() => openSession(item.id)}
                    className={`w-full rounded-lg px-3 py-2.5 text-left transition hover:bg-ink-50 dark:hover:bg-ink-800 ${
                      active ? 'bg-brand-50 dark:bg-brand-900/30' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-ink-900 dark:text-ink-50">
                          {item.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <Badge>{typeLabel(item.contentType)}</Badge>
                          <span className="text-xs text-ink-500">{formatDate(item.updatedAt)}</span>
                        </div>
                      </div>
                      <span
                        role="button"
                        tabIndex={0}
                        className="rounded px-1 text-ink-400 hover:bg-ink-100 dark:hover:bg-ink-700"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuId(menuId === item.id ? null : item.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.stopPropagation();
                            setMenuId(menuId === item.id ? null : item.id);
                          }
                        }}
                        aria-label="More options"
                      >
                        ⋯
                      </span>
                    </div>
                  </button>
                  {menuId === item.id ? (
                    <div className="absolute right-2 top-10 z-10 w-36 rounded-lg border border-ink-200 bg-white p-1 shadow-soft dark:border-ink-600 dark:bg-ink-800">
                      <button className="btn-ghost w-full justify-start text-sm" onClick={() => rename(item.id)}>
                        Rename
                      </button>
                      <button className="btn-ghost w-full justify-start text-sm" onClick={() => archive(item.id)}>
                        Archive
                      </button>
                      <button className="btn-ghost w-full justify-start text-sm text-red-600" onClick={() => remove(item.id)}>
                        Delete
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
