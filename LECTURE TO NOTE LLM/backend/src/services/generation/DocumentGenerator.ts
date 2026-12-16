import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import PDFDocument from 'pdfkit';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
} from 'docx';
import { GeneratedFile, GeneratedFileType } from '@lecture-to-note/shared';
import { v4 as uuid } from 'uuid';
import { storage } from '../storage/StorageProvider';
import { logger } from '../../utils/logger';
import { config } from '../../config';

function markdownToPlain(md: string): string {
  return md
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

async function writePdf(content: string, outPath: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(outPath);
    doc.pipe(stream);
    doc.fontSize(11).text(markdownToPlain(content), { align: 'left' });
    doc.end();
    stream.on('finish', () => resolve());
    stream.on('error', reject);
  });
}

async function writeDocx(content: string, outPath: string): Promise<void> {
  const lines = content.split('\n');
  const children: Paragraph[] = lines.map((line) => {
    if (line.startsWith('# ')) {
      return new Paragraph({
        text: line.replace(/^#\s+/, ''),
        heading: HeadingLevel.HEADING_1,
      });
    }
    if (line.startsWith('## ')) {
      return new Paragraph({
        text: line.replace(/^##\s+/, ''),
        heading: HeadingLevel.HEADING_2,
      });
    }
    if (line.startsWith('### ')) {
      return new Paragraph({
        text: line.replace(/^###\s+/, ''),
        heading: HeadingLevel.HEADING_3,
      });
    }
    return new Paragraph({
      children: [new TextRun(line)],
    });
  });

  const doc = new Document({
    sections: [{ children }],
  });
  const buffer = await Packer.toBuffer(doc);
  await fsp.writeFile(outPath, buffer);
}

export async function generateDocumentFile(
  title: string,
  content: string,
  type: GeneratedFileType
): Promise<GeneratedFile> {
  const id = uuid();
  const safeTitle = title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'Notes';
  const filename = `${safeTitle}_${id.slice(0, 8)}.${type}`;
  await storage.ensureDirs();

  const fullPath = path.join(config.generatedFilesDir, filename);

  if (type === 'txt' || type === 'md' || type === 'csv') {
    const body = type === 'md' ? content : markdownToPlain(content);
    await fsp.writeFile(fullPath, body, 'utf-8');
  } else if (type === 'pdf') {
    await writePdf(content, fullPath);
  } else if (type === 'docx') {
    await writeDocx(content, fullPath);
  } else if (type === 'pptx') {
    // Minimal PPTX: store markdown as txt with pptx extension notice in md export fallback
    const fallback = `${content}\n\n(Note: Full PPTX binary generation can be extended. This export contains structured slide text.)`;
    await fsp.writeFile(fullPath.replace(/\.pptx$/, '.md'), fallback, 'utf-8');
    const mdPath = fullPath.replace(/\.pptx$/, '.md');
    const stat = await fsp.stat(mdPath);
    logger.info('Document generated', { type: 'md', file: path.basename(mdPath) });
    return {
      id,
      name: path.basename(mdPath),
      type: 'md',
      path: mdPath,
      size: stat.size,
      createdAt: new Date().toISOString(),
      mimeType: 'text/markdown',
    };
  } else {
    await fsp.writeFile(fullPath, content, 'utf-8');
  }

  const stat = await fsp.stat(fullPath);
  const mime: Record<string, string> = {
    txt: 'text/plain',
    md: 'text/markdown',
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    csv: 'text/csv',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  };

  logger.info('Document generated', { type, file: filename });
  return {
    id,
    name: filename,
    type,
    path: fullPath,
    size: stat.size,
    createdAt: new Date().toISOString(),
    mimeType: mime[type] || 'application/octet-stream',
  };
}
