import { useCallback, useState } from 'react';
import { SessionSettings } from '@lecture-to-note/shared';
import { api } from '../../services/api';
import { useAppStore } from '../../stores/appStore';
import { Button } from '../ui/Primitives';
import { ProcessingProgress } from './ProcessingProgress';

type Mode = 'files' | 'link' | 'text';

interface SelectedFile {
  file: File;
  status: string;
}

const defaultSettings: SessionSettings = {
  noteStyle: 'standard',
  difficulty: 'intermediate',
  outputFormat: 'notes',
  studyMode: 'standard',
};

export function UploadWorkspace({
  onSessionReady,
}: {
  onSessionReady: (sessionId: string) => void;
}) {
  const [mode, setMode] = useState<Mode>('files');
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [link, setLink] = useState('');
  const [text, setText] = useState('');
  const [settings, setSettings] = useState<SessionSettings>(defaultSettings);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const setStoreError = useAppStore((s) => s.setError);

  const addFiles = useCallback((list: FileList | File[]) => {
    const next = Array.from(list).map((file) => ({ file, status: 'Waiting' }));
    setFiles((prev) => [...prev, ...next]);
  }, []);

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  }

  async function startProcessing() {
    setError(null);
    setStoreError(null);
    setBusy(true);
    try {
      let fileIds: string[] | undefined;
      if (mode === 'files' && files.length) {
        setFiles((prev) => prev.map((f) => ({ ...f, status: 'Uploading' })));
        const uploaded = await api.upload(files.map((f) => f.file));
        fileIds = uploaded.files.map((f) => f.fileId);
        setFiles((prev) => prev.map((f) => ({ ...f, status: 'Uploaded' })));
      }

      const result = await api.process({
        fileIds,
        text: mode === 'text' ? text : undefined,
        link: mode === 'link' ? link : undefined,
        settings,
      });
      setSessionId(result.sessionId);
      setFiles((prev) => prev.map((f) => ({ ...f, status: 'Processing' })));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Processing failed';
      setError(msg);
      setBusy(false);
    }
  }

  function formatSize(n: number) {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <div className="space-y-6">
      <div className="card-surface p-6 shadow-soft">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
          Turn your lectures into clear, useful notes.
        </h1>
        <p className="mt-3 max-w-2xl text-ink-600 dark:text-ink-300">
          Upload a lecture, document, recording, or link and let AI organize the knowledge for you.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant={mode === 'files' ? 'primary' : 'secondary'} onClick={() => setMode('files')}>
            Browse Files
          </Button>
          <Button variant={mode === 'link' ? 'primary' : 'secondary'} onClick={() => setMode('link')}>
            Paste Link
          </Button>
          <Button variant={mode === 'text' ? 'primary' : 'secondary'} onClick={() => setMode('text')}>
            Type Text
          </Button>
        </div>

        {mode === 'files' ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`mt-6 rounded-xl border-2 border-dashed px-6 py-12 text-center transition ${
              dragging
                ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20'
                : 'border-ink-200 bg-ink-50/60 dark:border-ink-600 dark:bg-ink-900/40'
            }`}
          >
            <p className="text-lg font-semibold text-ink-800 dark:text-ink-100">Drop your files here</p>
            <p className="mt-2 text-sm text-ink-500">
              Audio, video, PDF, documents, images or supported links
            </p>
            <label className="btn-primary mt-5 inline-flex cursor-pointer">
              Browse Files
              <input
                type="file"
                className="hidden"
                multiple
                accept=".mp3,.wav,.m4a,.aac,.ogg,.mp4,.mov,.webm,.mkv,.pdf,.doc,.docx,.txt,.md,.pptx,.xlsx,.jpg,.jpeg,.png,.webp"
                onChange={(e) => e.target.files && addFiles(e.target.files)}
              />
            </label>
          </div>
        ) : null}

        {mode === 'link' ? (
          <div className="mt-6">
            <label className="block text-sm font-medium text-ink-700 dark:text-ink-200">
              Paste a public link
              <input
                className="input mt-2"
                placeholder="https://..."
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </label>
            <p className="mt-2 text-xs text-ink-500">
              Respects platform access restrictions and terms of service. Private content cannot be accessed.
            </p>
          </div>
        ) : null}

        {mode === 'text' ? (
          <div className="mt-6">
            <label className="block text-sm font-medium text-ink-700 dark:text-ink-200">
              Paste or type your lecture/content here...
              <textarea
                className="input mt-2 min-h-[180px]"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste or type your lecture/content here..."
              />
            </label>
          </div>
        ) : null}

        {files.length > 0 && mode === 'files' ? (
          <ul className="mt-4 space-y-2">
            {files.map((item, idx) => (
              <li
                key={`${item.file.name}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm dark:border-ink-700 dark:bg-ink-800"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">{item.file.name}</div>
                  <div className="text-xs text-ink-500">
                    {item.file.type || 'file'} · {formatSize(item.file.size)} · {item.status}
                  </div>
                </div>
                <button
                  className="btn-ghost"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove file"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">
            <span className="mb-1 block text-ink-600">Note Style</span>
            <select
              className="input"
              value={settings.noteStyle}
              onChange={(e) => setSettings({ ...settings, noteStyle: e.target.value as SessionSettings['noteStyle'] })}
            >
              <option value="quick">Quick</option>
              <option value="standard">Standard</option>
              <option value="detailed">Detailed</option>
              <option value="exam_focused">Exam Focused</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-ink-600">Difficulty</span>
            <select
              className="input"
              value={settings.difficulty}
              onChange={(e) => setSettings({ ...settings, difficulty: e.target.value as SessionSettings['difficulty'] })}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-ink-600">Output</span>
            <select
              className="input"
              value={settings.outputFormat}
              onChange={(e) =>
                setSettings({ ...settings, outputFormat: e.target.value as SessionSettings['outputFormat'] })
              }
            >
              <option value="notes">Notes</option>
              <option value="qa">Q&A</option>
              <option value="revision">Revision Sheet</option>
              <option value="flashcards">Flashcards</option>
              <option value="exam_questions">Exam Questions</option>
              <option value="study_guide">Full Study Guide</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-ink-600">Study Mode</span>
            <select
              className="input"
              value={settings.studyMode}
              onChange={(e) => setSettings({ ...settings, studyMode: e.target.value as SessionSettings['studyMode'] })}
            >
              <option value="standard">Standard</option>
              <option value="exam_preparation">Exam Preparation</option>
              <option value="quick_revision">Quick Revision</option>
              <option value="deep_learning">Deep Learning</option>
            </select>
          </label>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            onClick={startProcessing}
            disabled={
              busy ||
              (mode === 'files' && files.length === 0) ||
              (mode === 'link' && !link.trim()) ||
              (mode === 'text' && !text.trim())
            }
          >
            {busy ? 'Processing...' : 'Upload Lecture'}
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              useAppStore.getState().clearSession();
              const session = await api.createSession('New Chat');
              useAppStore.getState().setSession(session);
              await useAppStore.getState().loadHistory();
              onSessionReady(session.id);
            }}
          >
            Start Chat Instead
          </Button>
        </div>

        {error ? (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </p>
        ) : null}
      </div>

      {sessionId ? (
        <ProcessingProgress
          sessionId={sessionId}
          onComplete={async (id) => {
            setBusy(false);
            await useAppStore.getState().loadSession(id);
            await useAppStore.getState().loadHistory();
            onSessionReady(id);
          }}
          onFailed={(msg) => {
            setBusy(false);
            setError(msg);
          }}
        />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ['Audio', 'MP3, WAV, M4A, AAC, OGG'],
          ['Video', 'MP4, MOV, WEBM, MKV'],
          ['Documents', 'PDF, DOC, DOCX, TXT, Markdown'],
          ['Images', 'JPG, PNG, WEBP with OCR when configured'],
          ['Links', 'Public pages & supported media links'],
          ['Text', 'Paste lecture notes directly'],
        ].map(([title, desc]) => (
          <div key={title} className="card-surface p-4">
            <div className="font-semibold text-ink-800 dark:text-ink-100">{title}</div>
            <p className="mt-1 text-sm text-ink-500">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
