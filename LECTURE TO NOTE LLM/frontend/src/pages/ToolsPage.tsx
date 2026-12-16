import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { HistorySidebar } from '../components/history/HistorySidebar';
import { AskMeChat } from '../components/chat/AskMeChat';
import { Button } from '../components/ui/Primitives';
import { api } from '../services/api';
import { useAppStore } from '../stores/appStore';

export function ToolsPage() {
  const session = useAppStore((s) => s.currentSession);
  const setSession = useAppStore((s) => s.setSession);
  const loadHistory = useAppStore((s) => s.loadHistory);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [qType, setQType] = useState('mcq');
  const [difficulty, setDifficulty] = useState('medium');
  const [count, setCount] = useState(10);
  const [output, setOutput] = useState('');

  async function ensureSession() {
    if (session) return session;
    const created = await api.createSession('ASK ME Session');
    setSession(created);
    await loadHistory();
    return created;
  }

  async function runQuestions() {
    setBusy(true);
    try {
      const s = await ensureSession();
      const { content } = await api.generateQuestions({
        sessionId: s.id,
        type: qType,
        difficulty,
        count,
      });
      setOutput(content);
      const fresh = await api.getSession(s.id);
      setSession(fresh);
      navigate(`/app/session/${s.id}`);
    } catch (e) {
      setOutput(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function runFlashcards() {
    setBusy(true);
    try {
      const s = await ensureSession();
      const { content } = await api.generateFlashcards(s.id, 12);
      setOutput(content);
      const fresh = await api.getSession(s.id);
      setSession(fresh);
    } catch (e) {
      setOutput(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <HistorySidebar />
      <main className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 md:p-6">
        <section className="card-surface p-6 shadow-soft">
          <h1 className="font-display text-3xl font-semibold">ASK ME & Study Tools</h1>
          <p className="mt-2 text-ink-600 dark:text-ink-300">
            Chat about any topic, or generate exam material from your current session.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={async () => {
                const s = await ensureSession();
                navigate(`/app/session/${s.id}`);
              }}
            >
              Open Chat
            </Button>
            <Button variant="secondary" onClick={() => navigate('/app/upload')}>
              Upload Lecture
            </Button>
            <Button variant="ghost" onClick={() => navigate('/app')}>
              Workspace Home
            </Button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              'Summarizer',
              'Flashcards',
              'MCQ Generator',
              'Exam Prep',
              'Concept Explainer',
              'Document Generator',
            ].map((tool) => (
              <div key={tool} className="rounded-lg border border-ink-200 px-4 py-3 text-sm font-semibold dark:border-ink-700">
                {tool}
              </div>
            ))}
          </div>
        </section>

        <section className="card-surface p-6">
          <h2 className="font-display text-xl font-semibold">Exam Question Generator</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="text-sm">
              Type
              <select className="input mt-1" value={qType} onChange={(e) => setQType(e.target.value)}>
                <option value="mcq">MCQ</option>
                <option value="short">Short Answer</option>
                <option value="long">Long Answer</option>
                <option value="viva">Viva</option>
                <option value="mixed">Mixed</option>
              </select>
            </label>
            <label className="text-sm">
              Difficulty
              <select className="input mt-1" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
                <option value="mixed">Mixed</option>
              </select>
            </label>
            <label className="text-sm">
              Number
              <input
                className="input mt-1"
                type="number"
                min={1}
                max={50}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button disabled={busy} onClick={runQuestions}>
              Generate Questions
            </Button>
            <Button variant="secondary" disabled={busy} onClick={runFlashcards}>
              Generate Flashcards
            </Button>
          </div>
          {output ? (
            <pre className="mt-4 max-h-80 overflow-auto rounded-lg bg-ink-50 p-4 text-sm dark:bg-ink-900">
              {output}
            </pre>
          ) : null}
        </section>

        <div className="h-[min(72vh,680px)]">
          <AskMeChat />
        </div>
      </main>
    </AppShell>
  );
}
