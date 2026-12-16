import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { HistorySidebar } from '../components/history/HistorySidebar';
import { UploadWorkspace } from '../components/upload/UploadWorkspace';
import { NotesEditor } from '../components/notes/NotesEditor';
import { AskMeChat } from '../components/chat/AskMeChat';
import { DashboardHome } from '../components/dashboard/DashboardHome';
import { SessionActionBar } from '../components/ui/StartFreshPanel';
import { useAppStore } from '../stores/appStore';

export function WorkspacePage({ mode }: { mode?: 'upload' | 'home' }) {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { currentSession, loadSession, loadingSession, error } = useAppStore();

  useEffect(() => {
    if (sessionId) void loadSession(sessionId);
  }, [sessionId, loadSession]);

  const showUpload = mode === 'upload' || (!sessionId && !currentSession && mode !== 'home');
  const showDashboard = mode === 'home' && !sessionId;

  return (
    <AppShell>
      <HistorySidebar />
      <main
        className={`flex min-h-0 flex-1 flex-col p-3 md:p-4 ${
          currentSession && sessionId ? 'overflow-hidden' : 'overflow-y-auto'
        }`}
      >
        {error ? (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </div>
        ) : null}

        {loadingSession ? <p className="text-sm text-ink-500">Loading session...</p> : null}

        {showDashboard ? <DashboardHome /> : null}

        {showUpload && !showDashboard ? (
          <UploadWorkspace
            onSessionReady={(id) => {
              if (id === 'ask-only') {
                navigate('/app/tools');
                return;
              }
              navigate(`/app/session/${id}`);
            }}
          />
        ) : null}

        {currentSession && sessionId ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display truncate text-2xl font-semibold md:text-3xl">
                  {currentSession.title}
                </h1>
                <p className="mt-1 text-sm text-ink-500">
                  Status: {currentSession.processingStatus.replace(/_/g, ' ')} · Type:{' '}
                  {currentSession.contentType}
                </p>
              </div>
              <SessionActionBar />
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden lg:flex-row">
              <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                <NotesEditor />
              </div>
              <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                <AskMeChat />
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </AppShell>
  );
}
