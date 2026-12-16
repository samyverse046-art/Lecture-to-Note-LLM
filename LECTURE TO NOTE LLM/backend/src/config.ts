import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

function findProjectRoot(start: string): string {
  let current = start;
  for (let i = 0; i < 8; i++) {
    const pkg = path.join(current, 'package.json');
    if (fs.existsSync(pkg)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(pkg, 'utf-8')) as { name?: string; workspaces?: unknown };
        if (parsed.name === 'lecture-to-note' || parsed.workspaces) {
          return current;
        }
      } catch {
        /* continue */
      }
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  // Fallback: if running from backend/, go up one
  if (path.basename(start) === 'backend' || path.basename(start) === 'dist') {
    return path.resolve(start, '..');
  }
  return path.resolve(start, '..');
}

const projectRoot = findProjectRoot(process.cwd());

dotenv.config({ path: path.join(projectRoot, '.env') });
dotenv.config();

function intEnv(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function resolveFromRoot(relativeOrAbsolute: string): string {
  if (path.isAbsolute(relativeOrAbsolute)) return relativeOrAbsolute;
  return path.resolve(projectRoot, relativeOrAbsolute);
}

export const config = {
  port: intEnv('PORT', 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  projectRoot,
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  geminiChatModel: process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite',
  geminiChatModel: process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite',
  whisperProvider: process.env.WHISPER_PROVIDER || 'local',
  whisperApiKey: process.env.WHISPER_API_KEY || '',
  whisperApiUrl: process.env.WHISPER_API_URL || '',
  tempUploadDir: resolveFromRoot(process.env.TEMP_UPLOAD_DIR || './temp/uploads'),
  tempProcessingDir: resolveFromRoot(process.env.TEMP_PROCESSING_DIR || './temp/processing'),
  generatedFilesDir: resolveFromRoot(process.env.GENERATED_FILES_DIR || './generated'),
  sessionsDir: resolveFromRoot(process.env.SESSIONS_DIR || './data/sessions'),
  tempFileRetentionMinutes: intEnv('TEMP_FILE_RETENTION_MINUTES', 60),
  maxFileSizeMb: intEnv('MAX_FILE_SIZE_MB', 500),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  cleanupIntervalMinutes: intEnv('CLEANUP_INTERVAL_MINUTES', 15),
};

export function assertAiConfigured(): void {
  if (!config.geminiApiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add it to your .env file.');
  }
}
