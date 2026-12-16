import { useEffect, useState } from 'react';
import { ProcessingStep } from '@lecture-to-note/shared';
import { api } from '../../services/api';

export function ProcessingProgress({
  sessionId,
  onComplete,
  onFailed,
}: {
  sessionId: string;
  onComplete: (id: string) => void;
  onFailed: (message: string) => void;
}) {
  const [steps, setSteps] = useState<ProcessingStep[]>([]);
  const [status, setStatus] = useState('processing');
  const [title, setTitle] = useState('Processing Lecture...');

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.processStatus(sessionId);
        if (!alive) return;
        setSteps(data.steps);
        setStatus(data.status);
        setTitle(data.title || 'Processing Lecture...');
        if (data.status === 'complete') {
          onComplete(sessionId);
          return;
        }
        if (data.status === 'failed') {
          onFailed(
            data.error === 'AI_UNAVAILABLE'
              ? 'The AI service is temporarily unavailable. Your session has been preserved.'
              : data.error === 'LINK_UNAVAILABLE'
                ? "We couldn't access this link. Make sure it is publicly accessible and try again."
                : "We couldn't process this file. Please try again or upload a different version."
          );
          return;
        }
        setTimeout(tick, 1200);
      } catch (e) {
        if (!alive) return;
        onFailed(e instanceof Error ? e.message : 'Processing failed');
      }
    };
    tick();
    return () => {
      alive = false;
    };
  }, [sessionId, onComplete, onFailed]);

  return (
    <div className="card-surface p-5 shadow-soft" aria-live="polite">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-ink-500">Status: {status.replace(/_/g, ' ')}</p>
      <ol className="mt-4 space-y-2">
        {steps.map((step) => (
          <li key={step.id} className="flex items-center gap-3 text-sm">
            <span className="w-5 text-center" aria-hidden>
              {step.status === 'complete' ? '✓' : step.status === 'active' ? '●' : step.status === 'failed' ? '✗' : '○'}
            </span>
            <span
              className={
                step.status === 'complete'
                  ? 'text-ink-700 dark:text-ink-200'
                  : step.status === 'active'
                    ? 'font-semibold text-brand-700 dark:text-brand-300'
                    : 'text-ink-400'
              }
            >
              {step.label}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
