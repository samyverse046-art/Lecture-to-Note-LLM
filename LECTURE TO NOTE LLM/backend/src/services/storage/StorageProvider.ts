import fs from 'fs/promises';
import path from 'path';
import { config } from '../../config';
import { logger } from '../../utils/logger';

export interface StorageProvider {
  ensureDirs(): Promise<void>;
  saveTemp(filename: string, data: Buffer): Promise<string>;
  readTemp(filePath: string): Promise<Buffer>;
  deleteTemp(filePath: string): Promise<void>;
  saveGenerated(filename: string, data: Buffer): Promise<string>;
  readGenerated(filePath: string): Promise<Buffer>;
  deleteGenerated(filePath: string): Promise<void>;
  listTempFiles(): Promise<Array<{ path: string; mtimeMs: number; size: number }>>;
}

export class LocalStorageProvider implements StorageProvider {
  async ensureDirs(): Promise<void> {
    await Promise.all([
      fs.mkdir(config.tempUploadDir, { recursive: true }),
      fs.mkdir(config.tempProcessingDir, { recursive: true }),
      fs.mkdir(config.generatedFilesDir, { recursive: true }),
      fs.mkdir(config.sessionsDir, { recursive: true }),
    ]);
  }

  async saveTemp(filename: string, data: Buffer): Promise<string> {
    const full = path.join(config.tempUploadDir, filename);
    await fs.writeFile(full, data);
    logger.info('Temp file saved', { filename });
    return full;
  }

  async readTemp(filePath: string): Promise<Buffer> {
    return fs.readFile(filePath);
  }

  async deleteTemp(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
      logger.info('Temp file deleted', { file: path.basename(filePath) });
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') throw err;
    }
  }

  async saveGenerated(filename: string, data: Buffer): Promise<string> {
    const full = path.join(config.generatedFilesDir, filename);
    await fs.writeFile(full, data);
    return full;
  }

  async readGenerated(filePath: string): Promise<Buffer> {
    return fs.readFile(filePath);
  }

  async deleteGenerated(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') throw err;
    }
  }

  async listTempFiles(): Promise<Array<{ path: string; mtimeMs: number; size: number }>> {
    const dirs = [config.tempUploadDir, config.tempProcessingDir];
    const results: Array<{ path: string; mtimeMs: number; size: number }> = [];
    for (const dir of dirs) {
      let entries: string[] = [];
      try {
        entries = await fs.readdir(dir);
      } catch {
        continue;
      }
      for (const entry of entries) {
        const full = path.join(dir, entry);
        try {
          const stat = await fs.stat(full);
          if (stat.isFile()) {
            results.push({ path: full, mtimeMs: stat.mtimeMs, size: stat.size });
          }
        } catch {
          /* ignore */
        }
      }
    }
    return results;
  }
}

export const storage: StorageProvider = new LocalStorageProvider();
