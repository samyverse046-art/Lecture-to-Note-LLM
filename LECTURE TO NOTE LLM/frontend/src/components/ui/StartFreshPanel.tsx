import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAppStore } from '../../stores/appStore';
import { Button } from '../ui/Primitives';

const actions = [
  {
    id: 'upload',
    title: 'Upload Lecture',
    desc: 'Turn audio, video, PDF, or text into notes',
    primary: true,
    path: '/app/upload',
  },
  {
    id: 'chat',
    title: 'New Chat',
    desc: 'Ask ASK ME anything — with or without files',
    primary: false,
    path: 'chat',
  },
  {
    id: 'home',
    title: 'Workspace Home',
    desc: 'See recent sessions and study tools',
    primary: false,
    path: '/app',
  },
] as const;

export function StartFreshPanel({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const clearSession = useAppStore((s) => s.clearSession);
  const setSession = useAppStore((s) => s.setSession);
  const loadHistory = useAppStore((s) => s.loadHistory);

  async function startFreshChat() {
    clearSession();
    const session = await api.createSession('New Chat');
    setSession(session);
    await loadHistory();
    navigate(`/app/session/${session.id}`);
  }

  return (
    <div className={compact ? 'grid gap-2 sm:grid-cols-3' : 'grid gap-3 sm:grid-cols-3'}>
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          onClick={() => {
            if (action.path === 'chat') void startFreshChat();
            else {
              clearSession();
              navigate(action.path);
            }
          }}
          className={`rounded-xl border p-4 text-left transition hover:border-brand-400 ${
            action.primary
              ? 'border-brand-300 bg-brand-50 dark:border-brand-700 dark:bg-brand-900/30'
              : 'border-ink-200 bg-white dark:border-ink-700 dark:bg-ink-800'
          }`}
        >
          <div className="font-semibold text-ink-900 dark:text-ink-50">{action.title}</div>
          {!compact ? (
            <p className="mt-1 text-sm text-ink-500">{action.desc}</p>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function SessionActionBar() {
  const navigate = useNavigate();
  const clearSession = useAppStore((s) => s.clearSession);
  const setSession = useAppStore((s) => s.setSession);
  const loadHistory = useAppStore((s) => s.loadHistory);

  async function newChat() {
    clearSession();
    const session = await api.createSession('New Chat');
    setSession(session);
    await loadHistory();
    navigate(`/app/session/${session.id}`);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => navigate('/app/upload')}>Upload Lecture</Button>
      <Button variant="secondary" onClick={() => void newChat()}>
        New Chat
      </Button>
      <Button
        variant="ghost"
        onClick={() => {
          clearSession();
          navigate('/app');
        }}
      >
        Fresh Start
      </Button>
    </div>
  );
}
