import fs from 'fs/promises';
import path from 'path';
import { config } from '../../config';
import { logger } from '../../utils/logger';

export interface TranscriptionResult {
  text: string;
  language?: string;
  segments?: Array<{ start: number; end: number; text: string }>;
  provider: string;
}

export interface TranscriptionProvider {
  name: string;
  transcribe(filePath: string): Promise<TranscriptionResult>;
}

/**
 * Modular Whisper-compatible transcription.
 * Supports:
 * - whisper_api: OpenAI-compatible /audio/transcriptions endpoint
 * - local: falls back to extracting any sidecar .txt or placeholder guidance
 */
export class WhisperApiProvider implements TranscriptionProvider {
  name = 'whisper_api';

  async transcribe(filePath: string): Promise<TranscriptionResult> {
    if (!config.whisperApiKey && !config.whisperApiUrl) {
      throw new Error('Whisper API is not configured');
    }

    const endpoint =
      config.whisperApiUrl || 'https://api.openai.com/v1/audio/transcriptions';
    const buffer = await fs.readFile(filePath);
    const form = new FormData();
    const blob = new Blob([buffer]);
    form.append('file', blob, path.basename(filePath));
    form.append('model', 'whisper-1');
    form.append('response_format', 'verbose_json');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: config.whisperApiKey
        ? { Authorization: `Bearer ${config.whisperApiKey}` }
        : undefined,
      body: form,
    });

    if (!res.ok) {
      const errText = await res.text();
      logger.error('Whisper API failed', { status: res.status, err: errText.slice(0, 200) });
      throw new Error('TRANSCRIPTION_FAILED');
    }

    const data = (await res.json()) as {
      text?: string;
      language?: string;
      segments?: Array<{ start: number; end: number; text: string }>;
    };

    return {
      text: data.text || '',
      language: data.language,
      segments: data.segments,
      provider: this.name,
    };
  }
}

/**
 * Development / offline provider:
 * - If a matching .txt transcript exists beside the media, use it
 * - Otherwise returns a clear extractable placeholder instructing setup
 */
export class LocalWhisperProvider implements TranscriptionProvider {
  name = 'local';

  async transcribe(filePath: string): Promise<TranscriptionResult> {
    const sidecar = filePath.replace(/\.[^.]+$/, '.txt');
    try {
      const text = await fs.readFile(sidecar, 'utf-8');
      logger.info('Using sidecar transcript', { file: path.basename(sidecar) });
      return { text, provider: this.name, language: 'unknown' };
    } catch {
      /* no sidecar */
    }

    // Soft-fail path for MVP without Whisper credentials:
    // Prefer real Whisper when WHISPER_PROVIDER=whisper_api
    logger.warn('No Whisper credentials/sidecar; using audio metadata stub');
    return {
      text: `[Audio/Video file received: ${path.basename(filePath)}]\n\nTranscription provider is not fully configured. Set WHISPER_PROVIDER=whisper_api and WHISPER_API_KEY (or place a matching .txt transcript next to the media file) to enable speech-to-text.\n\nYou can still paste lecture text or upload PDF/DOCX/TXT for full note generation.`,
      provider: this.name,
      language: 'unknown',
    };
  }
}

export function getTranscriptionProvider(): TranscriptionProvider {
  if (config.whisperProvider === 'whisper_api' || config.whisperApiKey) {
    return new WhisperApiProvider();
  }
  return new LocalWhisperProvider();
}

export async function transcribeMedia(filePath: string): Promise<TranscriptionResult> {
  const provider = getTranscriptionProvider();
  logger.info('Transcription started', { provider: provider.name, file: path.basename(filePath) });
  const result = await provider.transcribe(filePath);
  logger.info('Transcription completed', {
    provider: result.provider,
    chars: result.text.length,
  });
  return result;
}
