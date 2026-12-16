import path from 'path';
import { ContentType, SUPPORTED_EXTENSIONS } from '@lecture-to-note/shared';

const ALL_EXTS = [
  ...SUPPORTED_EXTENSIONS.audio,
  ...SUPPORTED_EXTENSIONS.video,
  ...SUPPORTED_EXTENSIONS.documents,
  ...SUPPORTED_EXTENSIONS.images,
];

export function sanitizeFilename(name: string): string {
  const base = path.basename(name);
  return base
    .replace(/[^\w.\- ()[\]]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

export function getExtension(filename: string): string {
  return path.extname(filename).toLowerCase();
}

export function isSupportedExtension(filename: string): boolean {
  return ALL_EXTS.includes(getExtension(filename) as (typeof ALL_EXTS)[number]);
}

export function detectContentType(filename: string, mime?: string): ContentType {
  const ext = getExtension(filename);
  if ((SUPPORTED_EXTENSIONS.audio as readonly string[]).includes(ext)) return 'audio';
  if ((SUPPORTED_EXTENSIONS.video as readonly string[]).includes(ext)) return 'video';
  if ((SUPPORTED_EXTENSIONS.images as readonly string[]).includes(ext)) return 'image';
  if (ext === '.pdf') return 'pdf';
  if (ext === '.docx') return 'docx';
  if (ext === '.doc') return 'doc';
  if (ext === '.txt') return 'txt';
  if (ext === '.md' || ext === '.markdown') return 'markdown';
  if (ext === '.pptx') return 'pptx';
  if (ext === '.xlsx') return 'xlsx';
  if (mime?.startsWith('audio/')) return 'audio';
  if (mime?.startsWith('video/')) return 'video';
  if (mime?.startsWith('image/')) return 'image';
  return 'text';
}

export function userFacingError(code: string): string {
  const map: Record<string, string> = {
    UPLOAD_FAILED: 'Your file could not be uploaded. Please check the file type and try again.',
    PROCESSING_FAILED: "We couldn't process this file. Please try again or upload a different version.",
    AI_UNAVAILABLE: 'The AI service is temporarily unavailable. Your session has been preserved.',
    UNSUPPORTED_FORMAT: 'This file format is currently not supported.',
    LINK_UNAVAILABLE: "We couldn't access this link. Make sure it is publicly accessible and try again.",
    NOT_FOUND: 'The requested resource was not found.',
    VALIDATION: 'The request could not be validated. Please check your input and try again.',
    FILE_TOO_LARGE: 'This file exceeds the maximum allowed size.',
  };
  return map[code] || 'Something went wrong. Please try again.';
}

export function chunkText(text: string, maxChars = 6000, overlap = 400): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    let end = Math.min(start + maxChars, cleaned.length);
    if (end < cleaned.length) {
      const breakAt = cleaned.lastIndexOf('\n\n', end);
      if (breakAt > start + maxChars * 0.5) end = breakAt;
    }
    chunks.push(cleaned.slice(start, end).trim());
    if (end >= cleaned.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks.filter(Boolean);
}
