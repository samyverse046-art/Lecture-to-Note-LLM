import { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '../../services/api';
import { useAppStore } from '../../stores/appStore';
import { Badge, Button } from '../ui/Primitives';

export function NotesEditor() {
  const session = useAppStore((s) => s.currentSession);
  const updateLocalNotes = useAppStore((s) => s.updateLocalNotes);
  const saveNotes = useAppStore((s) => s.saveNotes);
  const setSession = useAppStore((s) => s.setSession);
  const [editing, setEditing] = useState(false);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const knowledgeStatus = useMemo(() => {
    if (!session) return null;
    const rawGone = session.sources.every(
      (s) => s.status === 'processed_and_removed' || s.status === 'failed'
    );
    return {
      rawGone,
      hasKnowledge: Boolean(session.knowledge),
      hasNotes: Boolean(session.notes),
      hasChat: session.chat.length > 0,
    };
  }, [session]);

  if (!session) return null;

  function pushUndo(prev: string) {
    setUndoStack((s) => [...s, prev].slice(-30));
    setRedoStack([]);
  }

  async function regenerate() {
    setBusy(true);
    setMessage(null);
    try {
      const { session: updated } = await api.generateNotes(session!.id);
      setSession(updated);
      setMessage('Notes regenerated.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Failed to regenerate');
    } finally {
      setBusy(false);
    }
  }

  async function download(type: string) {
    setBusy(true);
    try {
      const { file } = await api.generateDocument(session!.id, type, session!.notes);
      window.open(`/api/file/${file.id}/download`, '_blank');
      const fresh = await api.getSession(session!.id);
      setSession(fresh);
      setMessage(`${file.name} ready.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card-surface pane-window shadow-soft">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-ink-100 px-4 py-3 dark:border-ink-700">
        <div>
          <h2 className="font-display text-lg font-semibold">Notes</h2>
          <p className="text-xs text-ink-500">{session.title}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Preview' : 'Edit'}
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              await saveNotes();
              setMessage('Saved.');
            }}
          >
            Save
          </Button>
          <Button
            variant="ghost"
            disabled={!undoStack.length}
            onClick={() => {
              const prev = undoStack.at(-1);
              if (prev == null) return;
              setRedoStack((r) => [...r, session.notes]);
              setUndoStack((u) => u.slice(0, -1));
              updateLocalNotes(prev);
            }}
          >
            Undo
          </Button>
          <Button
            variant="ghost"
            disabled={!redoStack.length}
            onClick={() => {
              const next = redoStack.at(-1);
              if (next == null) return;
              setUndoStack((u) => [...u, session.notes]);
              setRedoStack((r) => r.slice(0, -1));
              updateLocalNotes(next);
            }}
          >
            Redo
          </Button>
          <Button variant="ghost" onClick={() => navigator.clipboard.writeText(session.notes)}>
            Copy
          </Button>
          <Button variant="secondary" disabled={busy} onClick={regenerate}>
            Regenerate
          </Button>
        </div>
      </div>

      {knowledgeStatus ? (
        <div className="flex shrink-0 flex-wrap gap-2 border-b border-ink-100 px-4 py-2 dark:border-ink-700">
          <Badge tone="brand">Knowledge: {knowledgeStatus.hasKnowledge ? 'Available' : 'Pending'}</Badge>
          <Badge tone="success">Notes: {knowledgeStatus.hasNotes ? 'Available' : 'None'}</Badge>
          <Badge>Chat: {knowledgeStatus.hasChat ? 'Available' : 'None'}</Badge>
          <Badge tone="warn">
            Original file: {knowledgeStatus.rawGone ? 'Processed and removed' : 'Processing'}
          </Badge>
        </div>
      ) : null}

      <div className="pane-body p-4">
        {editing ? (
          <textarea
            className="input h-full min-h-[240px] resize-none font-mono text-[13px] leading-6"
            value={session.notes}
            onChange={(e) => {
              pushUndo(session.notes);
              updateLocalNotes(e.target.value);
            }}
            aria-label="Edit notes"
          />
        ) : (
          <div className="prose max-w-none dark:prose-invert prose-headings:font-display">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {session.notes || '_No notes yet. Upload material or ask ASK ME to generate notes._'}
            </ReactMarkdown>
          </div>
        )}

        {session.generatedFiles.length > 0 ? (
          <div className="mt-6 border-t border-ink-100 pt-4 dark:border-ink-700">
            <h3 className="text-sm font-semibold">Generated Files</h3>
            <ul className="mt-2 space-y-2">
              {session.generatedFiles.map((file) => (
                <li
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 px-3 py-2 text-sm dark:border-ink-700"
                >
                  <span>
                    {file.type.toUpperCase()} · {file.name}
                  </span>
                  <div className="flex gap-2">
                    <a className="btn-secondary" href={`/api/file/${file.id}/preview`} target="_blank" rel="noreferrer">
                      Preview
                    </a>
                    <a className="btn-primary" href={`/api/file/${file.id}/download`}>
                      Download
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-ink-100 px-4 py-3 dark:border-ink-700">
        <span className="text-sm font-medium text-ink-600">Download:</span>
        {['md', 'txt', 'pdf', 'docx'].map((t) => (
          <Button key={t} variant="secondary" disabled={busy || !session.notes} onClick={() => download(t)}>
            {t.toUpperCase()}
          </Button>
        ))}
        {message ? <span className="text-sm text-ink-500">{message}</span> : null}
      </div>
    </section>
  );
}
