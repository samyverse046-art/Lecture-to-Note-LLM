import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAppStore } from '../../stores/appStore';
import { Button } from '../ui/Primitives';
import { StartFreshPanel } from '../ui/StartFreshPanel';

export function DashboardHome() {
  const history = useAppStore((s) => s.history);
  const loadHistory = useAppStore((s) => s.loadHistory);
  const clearSession = useAppStore((s) => s.clearSession);
  const setSession = useAppStore((s) => s.setSession);
  const navigate = useNavigate();
  const [recentFiles, setRecentFiles] = useState<Array<{ sessionId: string; name: string; id: string }>>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    async function loadFiles() {
      const files: Array<{ sessionId: string; name: string; id: string }> = [];
      for (const item of history.slice(0, 8)) {
        try {
          const session = await api.getSession(item.id);
          session.generatedFiles.forEach((f) =>
            files.push({ sessionId: session.id, name: f.name, id: f.id })
          );
        } catch {
          /* ignore */
        }
      }
      setRecentFiles(files.slice(0, 6));
    }
    if (history.length) void loadFiles();
  }, [history]);

  async function startChat() {
    setBusy(true);
    try {
      clearSession();
      const session = await api.createSession('New Chat');
      setSession(session);
      await loadHistory();
      navigate(`/app/session/${session.id}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="card-surface p-6 shadow-soft">
        <h1 className="font-display text-3xl font-semibold">What would you like to do?</h1>
        <p className="mt-2 max-w-2xl text-ink-600 dark:text-ink-300">
          Upload a lecture to generate notes, or start chatting with ASK ME about any topic right away.
        </p>
        <div className="mt-5">
          <StartFreshPanel />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => navigate('/app/upload')}>
            Upload Lecture
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => void startChat()}>
            {busy ? 'Opening...' : 'Start New Chat'}
          </Button>
          <Button variant="ghost" onClick={() => navigate('/app/tools')}>
            Study Tools
          </Button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">Continue Learning</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {history.slice(0, 6).map((item) => (
            <Link
              key={item.id}
              to={`/app/session/${item.id}`}
              className="card-surface block p-4 transition hover:border-brand-300"
            >
              <div className="font-semibold">{item.title}</div>
              <div className="mt-1 text-xs text-ink-500">
                {item.contentType.toUpperCase()} · {new Date(item.updatedAt).toLocaleString()}
              </div>
            </Link>
          ))}
          {history.length === 0 ? (
            <p className="text-sm text-ink-500">No sessions yet. Upload a lecture or start a new chat.</p>
          ) : null}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">Quick Actions</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            className="card-surface px-4 py-3 text-left text-sm font-semibold hover:border-brand-300"
            onClick={() => navigate('/app/upload')}
          >
            Upload Lecture
          </button>
          <button
            type="button"
            className="card-surface px-4 py-3 text-left text-sm font-semibold hover:border-brand-300"
            onClick={() => void startChat()}
          >
            Ask ME Chat
          </button>
          <button
            type="button"
            className="card-surface px-4 py-3 text-left text-sm font-semibold hover:border-brand-300"
            onClick={() => navigate('/app/tools')}
          >
            Generate Questions
          </button>
          <button
            type="button"
            className="card-surface px-4 py-3 text-left text-sm font-semibold hover:border-brand-300"
            onClick={() => navigate('/app/tools')}
          >
            Flashcards & Exam Prep
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">Recent Notes</h2>
        <div className="space-y-2">
          {recentFiles.length === 0 ? (
            <p className="text-sm text-ink-500">Generated downloads will appear here.</p>
          ) : (
            recentFiles.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm dark:border-ink-700 dark:bg-ink-800"
              >
                <span>{f.name}</span>
                <a className="btn-secondary" href={`/api/file/${f.id}/download`}>
                  Download
                </a>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
