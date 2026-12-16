import path from 'path';
import { v4 as uuid } from 'uuid';
import {
  ContentType,
  DEFAULT_SESSION_SETTINGS,
  ProcessingStatus,
  ProcessingStep,
  Session,
  SessionSettings,
} from '@lecture-to-note/shared';
import { logger } from '../../utils/logger';
import { detectContentType } from '../../utils/helpers';
import { aiService } from '../ai/AIService';
import { extractFromFile, extractFromLink } from '../documents/DocumentService';
import { transcribeMedia } from '../transcription/WhisperService';
import { storage } from '../storage/StorageProvider';
import {
  createSession,
  getSession,
  saveSession,
} from '../storage/SessionStore';

export interface UploadedTempFile {
  id: string;
  originalName: string;
  path: string;
  size: number;
  mimeType: string;
  contentType: ContentType;
  createdAt: string;
}

const uploadIndex = new Map<string, UploadedTempFile>();

function stepsTemplate(): ProcessingStep[] {
  const now = new Date().toISOString();
  return [
    { id: 'upload', label: 'File uploaded', status: 'pending', updatedAt: now },
    { id: 'extract', label: 'Content extracted', status: 'pending', updatedAt: now },
    { id: 'transcribe', label: 'Speech converted to text', status: 'pending', updatedAt: now },
    { id: 'clean', label: 'Transcript cleaned', status: 'pending', updatedAt: now },
    { id: 'analyze', label: 'Analyzing topics', status: 'pending', updatedAt: now },
    { id: 'notes', label: 'Generating notes', status: 'pending', updatedAt: now },
    { id: 'ready', label: 'Preparing study material', status: 'pending', updatedAt: now },
  ];
}

async function setStep(
  session: Session,
  id: string,
  status: ProcessingStep['status'],
  processingStatus?: ProcessingStatus
) {
  const step = session.processingSteps.find((s) => s.id === id);
  if (step) {
    step.status = status;
    step.updatedAt = new Date().toISOString();
  }
  if (processingStatus) session.processingStatus = processingStatus;
  await saveSession(session);
}

export function registerUpload(meta: Omit<UploadedTempFile, 'id' | 'createdAt'>): UploadedTempFile {
  const file: UploadedTempFile = {
    ...meta,
    id: uuid(),
    createdAt: new Date().toISOString(),
  };
  uploadIndex.set(file.id, file);
  return file;
}

export function getUpload(id: string): UploadedTempFile | undefined {
  return uploadIndex.get(id);
}

export async function processInput(opts: {
  fileIds?: string[];
  text?: string;
  link?: string;
  title?: string;
  settings?: Partial<SessionSettings>;
  sessionId?: string;
}): Promise<Session> {
  const settings: SessionSettings = {
    ...DEFAULT_SESSION_SETTINGS,
    ...(opts.settings || {}),
  };

  let session =
    (opts.sessionId ? await getSession(opts.sessionId) : null) ||
    (await createSession({
      title: opts.title || 'New Study Session',
      settings,
      processingStatus: 'processing',
      processingSteps: stepsTemplate(),
    }));

  session.settings = settings;
  session.processingSteps = stepsTemplate();
  session.processingStatus = 'processing';
  session.error = undefined;
  await saveSession(session);

  // Run processing asynchronously so status endpoint can poll
  void runPipeline(session.id, opts).catch(async (err) => {
    logger.error('Processing pipeline failed', {
      sessionId: session!.id,
      error: err instanceof Error ? err.message : 'unknown',
    });
    const s = await getSession(session!.id);
    if (s) {
      s.processingStatus = 'failed';
      s.error =
        err instanceof Error && err.message === 'LINK_UNAVAILABLE'
          ? 'LINK_UNAVAILABLE'
          : err instanceof Error && err.message === 'AI_UNAVAILABLE'
            ? 'AI_UNAVAILABLE'
            : 'PROCESSING_FAILED';
      await saveSession(s);
    }
  });

  return session;
}

async function runPipeline(
  sessionId: string,
  opts: {
    fileIds?: string[];
    text?: string;
    link?: string;
    title?: string;
  }
) {
  const session = await getSession(sessionId);
  if (!session) return;

  await setStep(session, 'upload', 'complete', 'processing');

  const textParts: string[] = [];
  let dominantType: ContentType = 'text';
  const tempPathsToDelete: string[] = [];

  if (opts.text?.trim()) {
    textParts.push(opts.text.trim());
    session.sources.push({
      originalName: 'pasted-text.txt',
      contentType: 'text',
      status: 'processed_and_removed',
      uploadedAt: new Date().toISOString(),
      deletedAt: new Date().toISOString(),
    });
    dominantType = 'text';
  }

  if (opts.link?.trim()) {
    await setStep(session, 'extract', 'active', 'extracting');
    const extracted = await extractFromLink(opts.link.trim());
    textParts.push(extracted.text);
    session.sources.push({
      originalName: opts.link.trim(),
      contentType: 'link',
      status: 'processed_and_removed',
      uploadedAt: new Date().toISOString(),
      deletedAt: new Date().toISOString(),
    });
    dominantType = 'link';
    await setStep(session, 'extract', 'complete');
  }

  for (const fileId of opts.fileIds || []) {
    const upload = getUpload(fileId);
    if (!upload) continue;
    dominantType = upload.contentType;
    tempPathsToDelete.push(upload.path);

    session.sources.push({
      originalName: upload.originalName,
      contentType: upload.contentType,
      size: upload.size,
      mimeType: upload.mimeType,
      status: 'processing',
      uploadedAt: upload.createdAt,
    });
    await saveSession(session);

    if (upload.contentType === 'audio' || upload.contentType === 'video') {
      await setStep(session, 'extract', 'complete', 'transcribing');
      await setStep(session, 'transcribe', 'active', 'transcribing');
      const transcript = await transcribeMedia(upload.path);
      textParts.push(transcript.text);
      await setStep(session, 'transcribe', 'complete');
      await setStep(session, 'clean', 'active', 'cleaning');
      const cleaned = transcript.text
        .replace(/\[Music\]/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      textParts[textParts.length - 1] = cleaned;
      await setStep(session, 'clean', 'complete');
    } else {
      await setStep(session, 'extract', 'active', 'extracting');
      const extracted = await extractFromFile(upload.path, upload.contentType);
      textParts.push(
        extracted.pageCount
          ? `${extracted.text}\n\n[Source pages: ${extracted.pageCount}]`
          : extracted.text
      );
      await setStep(session, 'extract', 'complete');
      // Mark transcribe/clean as skipped-complete for non-media
      await setStep(session, 'transcribe', 'complete');
      await setStep(session, 'clean', 'complete');
    }

    const src = session.sources.find(
      (s) => s.originalName === upload.originalName && s.status === 'processing'
    );
    if (src) src.status = 'processed_and_removed';
  }

  if (!textParts.length) {
    throw new Error('PROCESSING_FAILED');
  }

  const combined = textParts.join('\n\n---\n\n');

  await setStep(session, 'analyze', 'active', 'analyzing');
  const { title, knowledge } = await aiService.analyzeLecture(combined);
  if (opts.title?.trim()) {
    session.title = opts.title.trim();
  } else if (session.title === 'New Study Session' || !session.title) {
    session.title = title;
  }
  knowledge.transcript =
    dominantType === 'audio' || dominantType === 'video' ? combined : knowledge.transcript;
  session.knowledge = knowledge;
  session.contentType = dominantType;
  await setStep(session, 'analyze', 'complete');

  await setStep(session, 'notes', 'active', 'generating_notes');
  const notes = await aiService.generateNotes(combined, session.settings);
  session.notes = notes;
  await setStep(session, 'notes', 'complete');

  await setStep(session, 'ready', 'active');
  // Persist knowledge BEFORE deleting raw files — critical product rule
  await saveSession(session);

  for (const p of tempPathsToDelete) {
    await storage.deleteTemp(p);
  }
  for (const fileId of opts.fileIds || []) {
    uploadIndex.delete(fileId);
  }

  for (const src of session.sources) {
    if (src.status === 'processing') {
      src.status = 'processed_and_removed';
    }
    if (!src.deletedAt && src.status === 'processed_and_removed') {
      src.deletedAt = new Date().toISOString();
    }
  }

  await setStep(session, 'ready', 'complete', 'complete');
  logger.info('Processing complete; raw files deleted; knowledge retained', {
    sessionId: session.id,
  });
}

export function contentTypeFromName(name: string, mime?: string): ContentType {
  return detectContentType(name, mime);
}

export function buildStoredFilename(original: string): string {
  const ext = path.extname(original);
  return `${Date.now()}-${uuid().slice(0, 8)}${ext}`;
}
