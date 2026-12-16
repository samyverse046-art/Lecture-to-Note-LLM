import fs from 'fs/promises';
import path from 'path';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import { ContentType } from '@lecture-to-note/shared';
import { logger } from '../../utils/logger';

export interface ExtractionResult {
  text: string;
  pageCount?: number;
  warnings?: string[];
}

export async function extractFromFile(
  filePath: string,
  contentType: ContentType
): Promise<ExtractionResult> {
  const ext = path.extname(filePath).toLowerCase();
  logger.info('Document extraction started', { file: path.basename(filePath), contentType });

  if (contentType === 'pdf' || ext === '.pdf') {
    const buffer = await fs.readFile(filePath);
    const data = await pdfParse(buffer);
    return {
      text: cleanExtractedText(data.text),
      pageCount: data.numpages,
    };
  }

  if (contentType === 'docx' || ext === '.docx') {
    const result = await mammoth.extractRawText({ path: filePath });
    return {
      text: cleanExtractedText(result.value),
      warnings: result.messages?.map((m) => m.message),
    };
  }

  if (
    contentType === 'txt' ||
    contentType === 'markdown' ||
    contentType === 'text' ||
    ['.txt', '.md', '.markdown', '.csv'].includes(ext)
  ) {
    const text = await fs.readFile(filePath, 'utf-8');
    return { text: cleanExtractedText(text) };
  }

  if (contentType === 'image' || ['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
    // OCR is modular — without an OCR provider, note the image for Gemini multimodal later
    return {
      text: `[Image uploaded: ${path.basename(filePath)}]\nOCR provider not configured. Describe or paste relevant text from this image into ASK ME, or configure an OCR service.`,
      warnings: ['OCR not configured'],
    };
  }

  if (contentType === 'pptx' || ext === '.pptx') {
    // Basic: read as zip text-ish is complex; for MVP extract notice
    return {
      text: `[PowerPoint file: ${path.basename(filePath)}]\nFull PPTX parsing can be enabled with an additional parser. For now, export slides to PDF/TXT for best results.`,
      warnings: ['Limited PPTX support'],
    };
  }

  if (contentType === 'doc' || ext === '.doc') {
    return {
      text: `[Legacy DOC file: ${path.basename(filePath)}]\nPlease convert to DOCX or PDF for best results.`,
      warnings: ['Legacy DOC limited support'],
    };
  }

  // Fallback: try utf-8 read
  try {
    const text = await fs.readFile(filePath, 'utf-8');
    return { text: cleanExtractedText(text) };
  } catch {
    return {
      text: '',
      warnings: ['Unable to extract text from this file'],
    };
  }
}

export async function extractFromLink(url: string): Promise<ExtractionResult> {
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('Invalid protocol');
    }

    // YouTube: do not bypass ToS — provide guidance + title fetch if oEmbed available
    if (
      parsed.hostname.includes('youtube.com') ||
      parsed.hostname.includes('youtu.be')
    ) {
      try {
        const oembed = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
        );
        if (oembed.ok) {
          const data = (await oembed.json()) as { title?: string; author_name?: string };
          return {
            text: `YouTube video: ${data.title || url}\nAuthor: ${data.author_name || 'unknown'}\nURL: ${url}\n\nNote: Full YouTube audio download/transcription must respect YouTube terms of service and may require a separate licensed pipeline. Paste a transcript or upload an audio file you own for full processing.`,
            warnings: ['YouTube content access is restricted by platform terms'],
          };
        }
      } catch {
        /* fall through */
      }
      return {
        text: `YouTube link provided: ${url}\nUnable to fetch metadata. Upload a transcript or owned recording for processing.`,
        warnings: ['Link metadata unavailable'],
      };
    }

    const res = await fetch(url, {
      headers: { 'User-Agent': 'LectureToNote/1.0 (educational; respectful fetch)' },
      redirect: 'follow',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text') && !contentType.includes('html') && !contentType.includes('json')) {
      return {
        text: `Link points to a non-text resource (${contentType}). Download and upload the file directly if you have rights to use it.`,
        warnings: ['Non-text link'],
      };
    }
    const html = await res.text();
    const text = htmlToText(html).slice(0, 100000);
    return { text: cleanExtractedText(text) };
  } catch (err) {
    logger.warn('Link extraction failed', {
      error: err instanceof Error ? err.message : 'unknown',
    });
    throw new Error('LINK_UNAVAILABLE');
  }
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanExtractedText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
