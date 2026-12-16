import {
  ChatResponse,
  GeneratedFile,
  HistoryItem,
  Session,
  SessionSettings,
  UploadResponse,
} from '@lecture-to-note/shared';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let message = 'Something went wrong. Please try again.';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ ok: boolean }>('/api/health'),

  upload: async (files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    return request<{ files: UploadResponse[] }>('/api/upload', { method: 'POST', body: form });
  },

  process: (body: {
    fileIds?: string[];
    text?: string;
    link?: string;
    title?: string;
    sessionId?: string;
    settings?: Partial<SessionSettings>;
  }) =>
    request<{ sessionId: string; status: string }>('/api/process', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  processStatus: (id: string) =>
    request<{
      sessionId: string;
      status: string;
      steps: Session['processingSteps'];
      title: string;
      error?: string;
    }>(`/api/process/${id}/status`),

  getSession: (id: string) => request<Session>(`/api/session/${id}`),

  createSession: (title?: string) =>
    request<Session>('/api/session', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  updateSession: (
    id: string,
    body: Partial<{ title: string; archived: boolean; notes: string; settings: Partial<SessionSettings> }>
  ) =>
    request<Session>(`/api/session/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteSession: (id: string) =>
    request<void>(`/api/session/${id}`, { method: 'DELETE' }),

  history: (params?: { search?: string; sort?: string; archived?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.sort) q.set('sort', params.sort);
    if (params?.archived) q.set('archived', 'true');
    const qs = q.toString();
    return request<{ items: HistoryItem[] }>(`/api/history${qs ? `?${qs}` : ''}`);
  },

  chat: (body: {
    sessionId: string;
    message: string;
    attachments?: string[];
    mode?: 'source_first' | 'general' | 'mixed';
  }) =>
    request<ChatResponse & { session: Session }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  streamChat: async (
    body: {
      sessionId: string;
      message: string;
      attachments?: string[];
      mode?: 'source_first' | 'general' | 'mixed';
    },
    handlers: {
      onStart?: (data: {
        messageId: string;
        userMessageId: string;
        sources?: ChatResponse['sources'];
        suggestedActions?: string[];
        isSourceBased?: boolean;
        isGeneralKnowledge?: boolean;
      }) => void;
      onDelta?: (text: string) => void;
      onDone?: (data: { messageId: string; session: Session }) => void;
      onError?: (message: string) => void;
    }
  ) => {
    const res = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok || !res.body) {
      let message = 'The AI service is temporarily unavailable. Your session has been preserved.';
      try {
        const data = (await res.json()) as { error?: string };
        if (data.error) message = data.error;
      } catch {
        /* ignore */
      }
      throw new Error(message);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    const dispatch = (block: string) => {
      const event = block.match(/^event:\s*(.+)$/m)?.[1]?.trim();
      const dataRaw = block
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.replace(/^data:\s?/, ''))
        .join('\n');
      if (!event || !dataRaw) return;
      const data = JSON.parse(dataRaw) as Record<string, unknown>;
      if (event === 'start') handlers.onStart?.(data as never);
      if (event === 'delta') handlers.onDelta?.(String(data.text || ''));
      if (event === 'done') handlers.onDone?.(data as never);
      if (event === 'error') handlers.onError?.(String(data.error || 'Chat failed'));
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const part of parts) dispatch(part);
    }
    if (buffer.trim()) dispatch(buffer);
  },

  generateNotes: (sessionId: string, settings?: Partial<SessionSettings>) =>
    request<{ notes: string; session: Session }>('/api/generate-notes', {
      method: 'POST',
      body: JSON.stringify({ sessionId, settings }),
    }),

  generateQuestions: (body: {
    sessionId: string;
    type: string;
    difficulty: string;
    count: number;
  }) =>
    request<{ content: string }>('/api/generate-questions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  generateFlashcards: (sessionId: string, count?: number) =>
    request<{ content: string }>('/api/generate-flashcards', {
      method: 'POST',
      body: JSON.stringify({ sessionId, count }),
    }),

  generateDocument: (sessionId: string, type: string, content?: string) =>
    request<{ file: GeneratedFile }>('/api/generate-document', {
      method: 'POST',
      body: JSON.stringify({ sessionId, type, content }),
    }),

  privacy: () => request<{ title: string; points: string[] }>('/api/privacy'),
};
