import { useEffect, useState } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { HistorySidebar } from '../components/history/HistorySidebar';
import { Button } from '../components/ui/Primitives';
import { api } from '../services/api';
import { useAppStore } from '../stores/appStore';

export function SettingsPage() {
  const { theme, setTheme, currentSession, updateSettings } = useAppStore();
  const [privacy, setPrivacy] = useState<string[]>([]);

  useEffect(() => {
    api.privacy().then((p) => setPrivacy(p.points)).catch(() => undefined);
  }, []);

  return (
    <AppShell>
      <HistorySidebar />
      <main className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 md:p-6">
        <section className="card-surface p-6 shadow-soft">
          <h1 className="font-display text-3xl font-semibold">Settings</h1>
          <p className="mt-2 text-ink-600 dark:text-ink-300">
            AI preferences, note style, theme, storage, and privacy controls.
          </p>
        </section>

        <section className="card-surface p-6">
          <h2 className="font-semibold">Theme</h2>
          <div className="mt-3 flex gap-2">
            <Button variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => setTheme('light')}>
              Light
            </Button>
            <Button variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => setTheme('dark')}>
              Dark
            </Button>
          </div>
        </section>

        {currentSession ? (
          <section className="card-surface p-6">
            <h2 className="font-semibold">Note preferences (current session)</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                Note Style
                <select
                  className="input mt-1"
                  value={currentSession.settings.noteStyle}
                  onChange={(e) =>
                    updateSettings({ noteStyle: e.target.value as typeof currentSession.settings.noteStyle })
                  }
                >
                  <option value="quick">Quick</option>
                  <option value="standard">Standard</option>
                  <option value="detailed">Detailed</option>
                  <option value="exam_focused">Exam Focused</option>
                </select>
              </label>
              <label className="text-sm">
                Difficulty
                <select
                  className="input mt-1"
                  value={currentSession.settings.difficulty}
                  onChange={(e) =>
                    updateSettings({
                      difficulty: e.target.value as typeof currentSession.settings.difficulty,
                    })
                  }
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </label>
            </div>
          </section>
        ) : null}

        <section className="card-surface p-6">
          <h2 className="font-semibold">Storage</h2>
          <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">
            Development uses local filesystem storage for temporary uploads, processed session JSON, and
            generated files. Production can switch providers without rewriting core logic.
          </p>
        </section>

        <section className="card-surface p-6">
          <h2 className="font-semibold">Privacy & Data</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink-600 dark:text-ink-300">
            {privacy.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
      </main>
    </AppShell>
  );
}
