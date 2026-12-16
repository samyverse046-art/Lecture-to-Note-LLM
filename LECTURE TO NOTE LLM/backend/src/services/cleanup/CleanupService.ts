import path from 'path';
import { config } from '../../config';
import { logger } from '../../utils/logger';
import { storage } from '../storage/StorageProvider';

export async function cleanupExpiredTempFiles(): Promise<number> {
  const retentionMs = config.tempFileRetentionMinutes * 60 * 1000;
  const now = Date.now();
  const files = await storage.listTempFiles();
  let deleted = 0;

  for (const file of files) {
    if (now - file.mtimeMs > retentionMs) {
      await storage.deleteTemp(file.path);
      deleted += 1;
      logger.info('Expired temp file cleaned', { file: path.basename(file.path) });
    }
  }

  return deleted;
}

export function startCleanupScheduler(): NodeJS.Timeout {
  const intervalMs = config.cleanupIntervalMinutes * 60 * 1000;
  logger.info('Cleanup scheduler started', {
    everyMinutes: config.cleanupIntervalMinutes,
    retentionMinutes: config.tempFileRetentionMinutes,
  });
  return setInterval(() => {
    cleanupExpiredTempFiles().catch((err) => {
      logger.error('Cleanup job failed', {
        error: err instanceof Error ? err.message : 'unknown',
      });
    });
  }, intervalMs);
}
