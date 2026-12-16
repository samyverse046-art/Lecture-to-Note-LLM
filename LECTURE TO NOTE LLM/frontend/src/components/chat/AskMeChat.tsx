import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '../../services/api';
import { useAppStore } from '../../stores/appStore';
import { Badge, Button } from '../ui/Primitives';

const STARTERS = [
  'Explain this topic simply',
  'Summarize key points',
  'Make 5 exam questions',
  'Help me revise quickly',
];

export function AskMeChat() {
  const navigate = useNavigate();
  const session = useAppStore((s) => s.currentSession);
  const setSession = useAppStore((s) => s.setSession);
  const loadHistory = useAppStore((s) => s.loadHistory);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const typeQueue = useRef('');
  const typeTimer = useRef<number | null>(null);

  useEffect(() => {
    const thread = threadRef.current;
    if (!thread) return;
    thread.scrollTop = thread.scrollHeight;
  }, [session?.chat.length, session?.chat.at(-1)?.content]);

  async function startNewChat() {
    setStarting(true);
    setError(null);
    try {
      const created = await api.createSession('New Chat');
      setSession(created);
      await loadHistory();
      navigate(`/app/session/${created.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start chat');
    } finally {
      setStarting(false);
    }
  }

  if (!session) {
    return (
      <section className="card-surface h-full p-6 shadow-soft">
        <h2 className="font-display text-2xl font-semibold">ASK ME</h2>
        <p className="mt-2 text-ink-600 dark:text-ink-300">
          Ask any academic question — with or without an uploaded lecture. I will always answer politely and helpfully.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button disabled={starting} onClick={() => void startNewChat()}>
            {starting ? 'Starting...' : 'Start New Chat'}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/app/upload')}>
            Upload Lecture First
          </Button>
        </div>
        {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      </section>
    );
  }

  async function send(text?: string) {
    const content = (text ?? message).trim();
    if (!content || busy) return;
    setBusy(true);
    setError(null);
    try {
      let attachments: string[] | undefined;
      if (pendingFiles.length) {
        const uploaded = await api.upload(pendingFiles);
        attachments = uploaded.files.map((f) => f.fileId);
        setPendingFiles([]);
      }
      const result = await api.chat({
        sessionId: session!.id,
        message: content,
        attachments,
        mode: 'mixed',
      });
      setSession(result.session);
      setMessage('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chat failed');
    } finally {
      setBusy(false);
    }
  }

  async function runAction(action: string, sourceContent: string) {
    const prompts: Record<string, string> = {
      'Explain More': `Explain this in more depth:\n\n${sourceContent}`,
      Simplify: `Simplify this for a beginner:\n\n${sourceContent}`,
      'Make Notes': `Convert this into structured academic notes:\n\n${sourceContent}`,
      'Create Questions': `Create exam questions from this:\n\n${sourceContent}`,
      'Create Flashcards': `Create flashcards from this:\n\n${sourceContent}`,
      'Ask Follow-up': 'What should I study next based on this topic?',
    };
    if (action === 'Copy') {
      await navigator.clipboard.writeText(sourceContent);
      return;
    }
    if (action === 'Download') {
      await api.generateDocument(session!.id, 'md', sourceContent);
      const fresh = await api.getSession(session!.id);
      setSession(fresh);
      return;
    }
    await send(prompts[action] || action);
  }

  return (
    <section className="card-surface pane-window shadow-soft">
      <div className="shrink-0 border-b border-ink-100 px-4 py-3 dark:border-ink-700">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">ASK ME</h2>
            <p className="text-sm text-ink-500">
              Ask about your lecture, notes, or any topic. I answer everything politely.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => navigate('/app/upload')}>
              Upload
            </Button>
            <Button variant="ghost" disabled={starting} onClick={() => void startNewChat()}>
              New Chat
            </Button>
          </div>
        </div>
      </div>

      <div ref={threadRef} className="pane-body space-y-4 px-4 py-4" role="log" aria-live="polite">
        {session.chat.length === 0 ? (
          <div className="space-y-3">
            <p className="text-sm text-ink-500">
              Start with a suggestion, or type any question below.
            </p>
            <div className="flex flex-wrap gap-2">
              {STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-left text-sm hover:border-brand-400 dark:border-ink-600 dark:bg-ink-900"
                  onClick={() => void send(starter)}
                  disabled={busy}
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {session.chat.map((msg) => (
          <div
            key={msg.id}
            className={`max-w-[90%] rounded-xl px-4 py-3 text-sm ${
              msg.role === 'user'
                ? 'ml-auto bg-brand-700 text-white'
                : 'bg-ink-50 text-ink-800 dark:bg-ink-800 dark:text-ink-100'
            }`}
          >
            {msg.role === 'assistant' ? (
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              </div>
            ) : (
              <p className="whitespace-pre-wrap">{msg.content}</p>
            )}

            {msg.role === 'assistant' ? (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap gap-2">
                  {msg.isSourceBased ? <Badge tone="brand">From your material</Badge> : null}
                  {msg.isGeneralKnowledge ? <Badge tone="warn">General knowledge</Badge> : null}
                  {msg.sources?.map((s) => (
                    <Badge key={s.id}>{s.label}</Badge>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  {(
                    msg.suggestedActions?.length
                      ? msg.suggestedActions
                      : ['Copy', 'Explain More', 'Simplify', 'Make Notes', 'Create Questions', 'Create Flashcards', 'Download']
                  ).map((action) => (
                    <button
                      key={action}
                      className="rounded-md border border-ink-200 bg-white px-2 py-1 text-xs font-medium text-ink-700 hover:bg-ink-50 dark:border-ink-600 dark:bg-ink-900 dark:text-ink-200"
                      onClick={() => runAction(action, msg.content)}
                    >
                      {action}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="shrink-0 border-t border-ink-100 p-4 dark:border-ink-700">
        {pendingFiles.length > 0 ? (
          <ul className="mb-2 space-y-1 text-xs text-ink-500">
            {pendingFiles.map((f) => (
              <li key={f.name}>{f.name}</li>
            ))}
          </ul>
        ) : null}
        {error ? <p className="mb-2 text-sm text-red-600">{error}</p> : null}
        <div className="flex flex-wrap items-end gap-2">
          <label className="btn-secondary cursor-pointer">
            + Add File
            <input
              type="file"
              className="hidden"
              multiple
              accept=".mp3,.wav,.m4a,.aac,.ogg,.mp4,.mov,.webm,.mkv,.pdf,.doc,.docx,.txt,.md,.jpg,.jpeg,.png,.webp"
              onChange={(e) => {
                if (e.target.files) setPendingFiles(Array.from(e.target.files));
              }}
            />
          </label>
          <textarea
            className="input min-h-[44px] flex-1"
            rows={2}
            placeholder="Ask anything — lecture questions or any academic topic..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            aria-label="Message ASK ME"
          />
          <Button disabled={busy || !message.trim()} onClick={() => send()}>
            {busy ? 'Thinking...' : 'Send'}
          </Button>
        </div>
      </div>
    </section>
  );
}
