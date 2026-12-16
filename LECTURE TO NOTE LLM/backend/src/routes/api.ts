import { Router } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { z } from 'zod';
import { v4 as uuid } from 'uuid';
import { GeneratedFileType } from '@lecture-to-note/shared';
import { asyncHandler } from '../middleware/errorHandler';
import { uploadMiddleware } from '../middleware/upload';
import {
  contentTypeFromName,
  getUpload,
  processInput,
  registerUpload,
} from '../services/processing/ProcessingPipeline';
import {
  archiveSession,
  createSession,
  deleteSession,
  getSession,
  listSessions,
  renameSession,
  saveSession,
  updateSettings,
} from '../services/storage/SessionStore';
import { aiService } from '../services/ai/AIService';
import { generateDocumentFile } from '../services/generation/DocumentGenerator';
import { storage } from '../services/storage/StorageProvider';
import { logger } from '../utils/logger';
import { sanitizeFilename } from '../utils/helpers';

function paramId(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'lecture-to-note', time: new Date().toISOString() });
});

apiRouter.post(
  '/upload',
  uploadMiddleware.array('files', 10),
  asyncHandler(async (req, res) => {
    const files = req.files as Express.Multer.File[] | undefined;
    if (!files?.length) {
      throw new Error('UPLOAD_FAILED');
    }

    const uploaded = files.map((file) => {
      const contentType = contentTypeFromName(file.originalname, file.mimetype);
      const meta = registerUpload({
        originalName: sanitizeFilename(file.originalname),
        path: file.path,
        size: file.size,
        mimeType: file.mimetype,
        contentType,
      });
      logger.info('Upload completed', { fileId: meta.id, name: meta.originalName });
      return {
        fileId: meta.id,
        filename: meta.originalName,
        size: meta.size,
        contentType: meta.contentType,
        mimeType: meta.mimeType,
      };
    });

    res.status(201).json({ files: uploaded });
  })
);

apiRouter.post(
  '/process',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      fileIds: z.array(z.string()).optional(),
      text: z.string().optional(),
      link: z.string().url().optional().or(z.literal('')),
      title: z.string().optional(),
      sessionId: z.string().optional(),
      settings: z
        .object({
          noteStyle: z.enum(['quick', 'standard', 'detailed', 'exam_focused']).optional(),
          difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
          outputFormat: z
            .enum(['notes', 'qa', 'revision', 'flashcards', 'exam_questions', 'study_guide'])
            .optional(),
          studyMode: z
            .enum(['exam_preparation', 'quick_revision', 'deep_learning', 'standard'])
            .optional(),
        })
        .optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new Error('VALIDATION');

    const { fileIds, text, link, title, settings, sessionId } = parsed.data;
    if (!fileIds?.length && !text?.trim() && !link?.trim()) {
      throw new Error('VALIDATION');
    }

    if (fileIds) {
      for (const id of fileIds) {
        if (!getUpload(id)) throw new Error('NOT_FOUND');
      }
    }

    const session = await processInput({
      fileIds,
      text,
      link: link || undefined,
      title,
      settings,
      sessionId,
    });

    logger.info('Processing started', { sessionId: session.id });
    res.status(202).json({ sessionId: session.id, status: session.processingStatus });
  })
);

apiRouter.get(
  '/process/:id/status',
  asyncHandler(async (req, res) => {
    const session = await getSession(paramId(req.params.id));
    if (!session) throw new Error('NOT_FOUND');
    res.json({
      sessionId: session.id,
      status: session.processingStatus,
      steps: session.processingSteps,
      title: session.title,
      error: session.error,
    });
  })
);

apiRouter.get(
  '/session/:id',
  asyncHandler(async (req, res) => {
    const session = await getSession(paramId(req.params.id));
    if (!session) throw new Error('NOT_FOUND');
    res.json(session);
  })
);

apiRouter.patch(
  '/session/:id',
  asyncHandler(async (req, res) => {
    const session = await getSession(paramId(req.params.id));
    if (!session) throw new Error('NOT_FOUND');

    if (typeof req.body.title === 'string') {
      await renameSession(session.id, req.body.title);
    }
    if (typeof req.body.archived === 'boolean') {
      await archiveSession(session.id, req.body.archived);
    }
    if (typeof req.body.notes === 'string') {
      const fresh = await getSession(session.id);
      if (fresh) {
        if (fresh.notes) {
          fresh.notesHistory = [...(fresh.notesHistory || []), fresh.notes].slice(-20);
        }
        fresh.notes = req.body.notes;
        await saveSession(fresh);
      }
    }
    if (req.body.settings) {
      await updateSettings(session.id, req.body.settings);
    }

    const updated = await getSession(session.id);
    res.json(updated);
  })
);

apiRouter.delete(
  '/session/:id',
  asyncHandler(async (req, res) => {
    const ok = await deleteSession(paramId(req.params.id));
    if (!ok) throw new Error('NOT_FOUND');
    res.status(204).send();
  })
);

apiRouter.get(
  '/history',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const sort =
      req.query.sort === 'created' || req.query.sort === 'title' || req.query.sort === 'updated'
        ? req.query.sort
        : 'updated';
    const includeArchived = req.query.archived === 'true';
    const items = await listSessions({ search, sort, includeArchived });
    res.json({ items });
  })
);

const chatBodySchema = z.object({
  sessionId: z.string(),
  message: z.string().min(1),
  attachments: z.array(z.string()).optional(),
  mode: z.enum(['source_first', 'general', 'mixed']).optional(),
});

async function applyChatAttachments(session: Awaited<ReturnType<typeof getSession>>, fileIds?: string[]) {
  if (!session || !fileIds?.length) return session;
  const extras: string[] = [];
  for (const fileId of fileIds) {
    const upload = getUpload(fileId);
    if (!upload) continue;
    const { extractFromFile } = await import('../services/documents/DocumentService');
    const { transcribeMedia } = await import('../services/transcription/WhisperService');
    if (upload.contentType === 'audio' || upload.contentType === 'video') {
      const t = await transcribeMedia(upload.path);
      extras.push(t.text);
    } else {
      const e = await extractFromFile(upload.path, upload.contentType);
      extras.push(e.text);
    }
    await storage.deleteTemp(upload.path);
    session.sources.push({
      originalName: upload.originalName,
      contentType: upload.contentType,
      size: upload.size,
      mimeType: upload.mimeType,
      status: 'processed_and_removed',
      uploadedAt: upload.createdAt,
      deletedAt: new Date().toISOString(),
    });
  }
  if (extras.length) {
    if (!session.knowledge) {
      session.knowledge = {
        extractedText: extras.join('\n\n'),
        topics: [],
        subtopics: [],
        concepts: [],
        definitions: [],
        examples: [],
        formulas: [],
        questions: [],
        examPoints: [],
        chunks: [],
      };
    } else {
      session.knowledge.extractedText += `\n\n---\nAdditional material:\n${extras.join('\n\n')}`;
    }
    session.knowledge.chunks.push(
      ...extras.map((c, i) => ({
        id: `extra-${Date.now()}-${i}`,
        content: c.slice(0, 5000),
        topic: 'Additional upload',
      }))
    );
  }
  return session;
}

apiRouter.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const parsed = chatBodySchema.safeParse(req.body);
    if (!parsed.success) throw new Error('VALIDATION');

    let session = await getSession(parsed.data.sessionId);
    if (!session) throw new Error('NOT_FOUND');

    session = (await applyChatAttachments(session, parsed.data.attachments)) || session;

    const userMsg = {
      id: uuid(),
      role: 'user' as const,
      content: parsed.data.message,
      createdAt: new Date().toISOString(),
    };
    session.chat.push(userMsg);

    const result = await aiService.answerQuestion(
      session,
      parsed.data.message,
      parsed.data.mode || 'mixed'
    );

    const assistantMsg = {
      id: uuid(),
      role: 'assistant' as const,
      content: result.answer,
      createdAt: new Date().toISOString(),
      sources: result.sources,
      suggestedActions: result.suggestedActions,
      isSourceBased: result.isSourceBased,
      isGeneralKnowledge: result.isGeneralKnowledge,
    };
    session.chat.push(assistantMsg);
    await saveSession(session);

    res.json({
      answer: result.answer,
      sources: result.sources,
      suggestedActions: result.suggestedActions,
      isSourceBased: result.isSourceBased,
      isGeneralKnowledge: result.isGeneralKnowledge,
      messageId: assistantMsg.id,
      session,
    });
  })
);

apiRouter.post(
  '/chat/stream',
  asyncHandler(async (req, res) => {
    const parsed = chatBodySchema.safeParse(req.body);
    if (!parsed.success) throw new Error('VALIDATION');

    let session = await getSession(parsed.data.sessionId);
    if (!session) throw new Error('NOT_FOUND');
    session = (await applyChatAttachments(session, parsed.data.attachments)) || session;

    const userMsg = {
      id: uuid(),
      role: 'user' as const,
      content: parsed.data.message,
      createdAt: new Date().toISOString(),
    };
    session.chat.push(userMsg);

    const ctx = aiService.buildChatContext(session, parsed.data.message, parsed.data.mode || 'mixed');
    const assistantId = uuid();

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const send = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    send('start', {
      userMessageId: userMsg.id,
      messageId: assistantId,
      sources: ctx.sources,
      suggestedActions: ctx.suggestedActions,
      isSourceBased: ctx.isSourceBased,
      isGeneralKnowledge: ctx.isGeneralKnowledge,
    });

    let answer = '';
    try {
      for await (const chunk of aiService.streamAnswer(
        session,
        parsed.data.message,
        parsed.data.mode || 'mixed'
      )) {
        answer += chunk;
        send('delta', { text: chunk });
      }

      const cleaned = answer.replace(/<!--META[\s\S]*?META-->/, '').trim();
      const assistantMsg = {
        id: assistantId,
        role: 'assistant' as const,
        content: cleaned,
        createdAt: new Date().toISOString(),
        sources: ctx.sources,
        suggestedActions: ctx.suggestedActions,
        isSourceBased: ctx.isSourceBased,
        isGeneralKnowledge: ctx.isGeneralKnowledge,
      };
      session.chat.push(assistantMsg);
      await saveSession(session);
      send('done', { messageId: assistantId, session });
      res.end();
    } catch (err) {
      logger.error('Chat stream failed', {
        error: err instanceof Error ? err.message : 'unknown',
      });
      send('error', {
        error: 'The AI service is temporarily unavailable. Your session has been preserved.',
      });
      res.end();
    }
  })
);

apiRouter.post(
  '/generate-notes',
  asyncHandler(async (req, res) => {
    const session = await getSession(req.body.sessionId);
    if (!session) throw new Error('NOT_FOUND');
    if (req.body.settings) {
      session.settings = { ...session.settings, ...req.body.settings };
    }
    const material = session.knowledge?.extractedText || session.notes;
    if (!material) throw new Error('PROCESSING_FAILED');
    const notes = await aiService.generateNotes(material, session.settings);
    session.notesHistory = [...(session.notesHistory || []), session.notes].filter(Boolean).slice(-20);
    session.notes = notes;
    await saveSession(session);
    res.json({ notes, session });
  })
);

apiRouter.post(
  '/generate-questions',
  asyncHandler(async (req, res) => {
    const session = await getSession(req.body.sessionId);
    if (!session) throw new Error('NOT_FOUND');
    const type = req.body.type || 'mixed';
    const difficulty = req.body.difficulty || 'medium';
    const count = Number(req.body.count) || 10;
    const content = await aiService.generateQuestions(session, { type, difficulty, count });
    const assistantMsg = {
      id: uuid(),
      role: 'assistant' as const,
      content,
      createdAt: new Date().toISOString(),
      suggestedActions: ['Make Notes', 'Download', 'Create Flashcards'],
    };
    session.chat.push(assistantMsg);
    await saveSession(session);
    res.json({ content, messageId: assistantMsg.id });
  })
);

apiRouter.post(
  '/generate-flashcards',
  asyncHandler(async (req, res) => {
    const session = await getSession(req.body.sessionId);
    if (!session) throw new Error('NOT_FOUND');
    const count = Number(req.body.count) || 12;
    const content = await aiService.generateFlashcards(session, count);
    session.chat.push({
      id: uuid(),
      role: 'assistant',
      content,
      createdAt: new Date().toISOString(),
      suggestedActions: ['Download', 'Make Notes'],
    });
    await saveSession(session);
    res.json({ content });
  })
);

apiRouter.post(
  '/generate-document',
  asyncHandler(async (req, res) => {
    const session = await getSession(req.body.sessionId);
    if (!session) throw new Error('NOT_FOUND');
    const type = (req.body.type || 'md') as GeneratedFileType;
    const source = (req.body.content as string) || session.notes || '';
    if (!source) throw new Error('VALIDATION');
    const file = await generateDocumentFile(session.title, source, type);
    session.generatedFiles.push(file);
    await saveSession(session);
    res.status(201).json({ file });
  })
);

apiRouter.get(
  '/file/:id/download',
  asyncHandler(async (req, res) => {
    const fileId = paramId(req.params.id);
    const history = await listSessions({ includeArchived: true });
    for (const item of history) {
      const session = await getSession(item.id);
      const file = session?.generatedFiles.find((f) => f.id === fileId);
      if (file) {
        res.download(file.path, file.name);
        return;
      }
    }
    // Also allow direct path lookup in generated folder by id prefix
    throw new Error('NOT_FOUND');
  })
);

apiRouter.get(
  '/file/:id/preview',
  asyncHandler(async (req, res) => {
    const fileId = paramId(req.params.id);
    const history = await listSessions({ includeArchived: true });
    for (const item of history) {
      const session = await getSession(item.id);
      const file = session?.generatedFiles.find((f) => f.id === fileId);
      if (file) {
        if (['txt', 'md', 'csv'].includes(file.type)) {
          const text = await fs.readFile(file.path, 'utf-8');
          res.json({ id: file.id, name: file.name, type: file.type, content: text });
          return;
        }
        res.json({
          id: file.id,
          name: file.name,
          type: file.type,
          content: null,
          downloadUrl: `/api/file/${file.id}/download`,
        });
        return;
      }
    }
    throw new Error('NOT_FOUND');
  })
);

apiRouter.delete(
  '/file/:id',
  asyncHandler(async (req, res) => {
    const fileId = paramId(req.params.id);
    const history = await listSessions({ includeArchived: true });
    for (const item of history) {
      const session = await getSession(item.id);
      if (!session) continue;
      const idx = session.generatedFiles.findIndex((f) => f.id === fileId);
      if (idx >= 0) {
        const [file] = session.generatedFiles.splice(idx, 1);
        await storage.deleteGenerated(file.path);
        await saveSession(session);
        res.status(204).send();
        return;
      }
    }
    throw new Error('NOT_FOUND');
  })
);

apiRouter.post(
  '/session',
  asyncHandler(async (req, res) => {
    const session = await createSession({
      title: req.body.title || 'New Study Session',
      settings: req.body.settings,
    });
    res.status(201).json(session);
  })
);

apiRouter.get('/privacy', (_req, res) => {
  res.json({
    title: 'Privacy & Data',
    points: [
      'Raw uploaded files are stored temporarily only for processing.',
      'After successful processing, original uploads are deleted automatically.',
      'Processed knowledge (transcripts, structured notes, chat, generated files) is retained in the session so you can continue studying.',
      'Content may be sent to the configured AI provider (Gemini) to generate notes and answers.',
      'You can delete any session at any time from History.',
      'Abandoned temporary uploads are cleaned up based on TEMP_FILE_RETENTION_MINUTES.',
    ],
  });
});
