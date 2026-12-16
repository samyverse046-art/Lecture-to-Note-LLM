import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { storage } from './services/storage/StorageProvider';
import { startCleanupScheduler } from './services/cleanup/CleanupService';
import { apiRouter } from './routes/api';
import { errorHandler } from './middleware/errorHandler';
import { logger } from './utils/logger';

async function main() {
  await storage.ensureDirs();

  const app = express();
  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(
    rateLimit({
      windowMs: 60_000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please wait a moment and try again.', code: 'RATE_LIMIT' },
    })
  );

  app.use('/api', apiRouter);
  app.use(errorHandler);

  startCleanupScheduler();

  app.listen(config.port, () => {
    logger.info('LECTURE TO NOTE backend running', {
      port: config.port,
      env: config.nodeEnv,
      projectRoot: config.projectRoot,
      sessionsDir: config.sessionsDir,
      geminiConfigured: Boolean(config.geminiApiKey),
    });
  });
}

main().catch((err) => {
  logger.error('Failed to start server', {
    error: err instanceof Error ? err.message : 'unknown',
  });
  process.exit(1);
});
