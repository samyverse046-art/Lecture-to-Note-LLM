import fs from 'fs/promises';
import path from 'path';
import { v4 as uuid } from 'uuid';
import {
  ChatMessage,
  DEFAULT_SESSION_SETTINGS,
  HistoryItem,
  Session,
  SessionSettings,
  StructuredKnowledge,
} from '@lecture-to-note/shared';
import { config } from '../../config';
import { logger } from '../../utils/logger';

function sessionPath(id: string): string {
  return path.join(config.sessionsDir, `${id}.json`);
}

export async function createSession(partial?: Partial<Session>): Promise<Session> {
  const now = new Date().toISOString();
  const session: Session = {
    id: partial?.id || uuid(),
    title: partial?.title || 'New Study Session',
    createdAt: now,
    updatedAt: now,
    archived: false,
    contentType: partial?.contentType || 'text',
    settings: { ...DEFAULT_SESSION_SETTINGS, ...(partial?.settings || {}) },
    sources: partial?.sources || [],
    knowledge: partial?.knowledge || null,
    notes: partial?.notes || '',
    notesHistory: [],
    chat: partial?.chat || [],
    generatedFiles: partial?.generatedFiles || [],
    processingStatus: partial?.processingStatus || 'waiting',
    processingSteps: partial?.processingSteps || [],
    error: partial?.error,
  };
  await saveSession(session);
  return session;
}

export async function saveSession(session: Session): Promise<void> {
  session.updatedAt = new Date().toISOString();
  await fs.mkdir(config.sessionsDir, { recursive: true });
  await fs.writeFile(sessionPath(session.id), JSON.stringify(session, null, 2), 'utf-8');
}

export async function getSession(id: string): Promise<Session | null> {
  try {
    const raw = await fs.readFile(sessionPath(id), 'utf-8');
    return JSON.parse(raw) as Session;
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

export async function deleteSession(id: string): Promise<boolean> {
  try {
    const session = await getSession(id);
    if (session) {
      for (const file of session.generatedFiles) {
        try {
          await fs.unlink(file.path);
        } catch {
          /* ignore */
        }
      }
    }
    await fs.unlink(sessionPath(id));
    logger.info('Session deleted', { sessionId: id });
    return true;
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw err;
  }
}

export async function listSessions(opts?: {
  search?: string;
  includeArchived?: boolean;
  sort?: 'updated' | 'created' | 'title';
}): Promise<HistoryItem[]> {
  await fs.mkdir(config.sessionsDir, { recursive: true });
  const files = await fs.readdir(config.sessionsDir);
  const items: HistoryItem[] = [];

  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    try {
      const raw = await fs.readFile(path.join(config.sessionsDir, file), 'utf-8');
      const session = JSON.parse(raw) as Session;
      if (!opts?.includeArchived && session.archived) continue;

      if (opts?.search) {
        const q = opts.search.toLowerCase();
        const hay = [
          session.title,
          session.notes,
          ...(session.knowledge?.topics || []),
          ...(session.knowledge?.concepts || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }

      items.push({
        id: session.id,
        title: session.title,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        contentType: session.contentType,
        archived: session.archived,
        lastActivity: session.chat.at(-1)?.createdAt || session.updatedAt,
        processingStatus: session.processingStatus,
      });
    } catch {
      /* skip corrupt */
    }
  }

  const sort = opts?.sort || 'updated';
  items.sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title);
    if (sort === 'created') return b.createdAt.localeCompare(a.createdAt);
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return items;
}

export async function updateSessionKnowledge(
  id: string,
  knowledge: StructuredKnowledge,
  notes: string
): Promise<Session | null> {
  const session = await getSession(id);
  if (!session) return null;
  session.knowledge = knowledge;
  session.notes = notes;
  await saveSession(session);
  return session;
}

export async function appendChat(id: string, messages: ChatMessage[]): Promise<Session | null> {
  const session = await getSession(id);
  if (!session) return null;
  session.chat.push(...messages);
  await saveSession(session);
  return session;
}

export async function updateSettings(
  id: string,
  settings: Partial<SessionSettings>
): Promise<Session | null> {
  const session = await getSession(id);
  if (!session) return null;
  session.settings = { ...session.settings, ...settings };
  await saveSession(session);
  return session;
}

export async function renameSession(id: string, title: string): Promise<Session | null> {
  const session = await getSession(id);
  if (!session) return null;
  session.title = title.trim() || session.title;
  await saveSession(session);
  return session;
}

export async function archiveSession(id: string, archived = true): Promise<Session | null> {
  const session = await getSession(id);
  if (!session) return null;
  session.archived = archived;
  await saveSession(session);
  return session;
}
