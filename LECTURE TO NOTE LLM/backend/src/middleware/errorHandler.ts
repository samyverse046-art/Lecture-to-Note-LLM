import { Request, Response, NextFunction } from 'express';
import { userFacingError } from '../utils/helpers';
import { logger } from '../utils/logger';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const message = err instanceof Error ? err.message : 'UNKNOWN';
  logger.error('Request error', { error: message });

  const known = [
    'UPLOAD_FAILED',
    'PROCESSING_FAILED',
    'AI_UNAVAILABLE',
    'UNSUPPORTED_FORMAT',
    'LINK_UNAVAILABLE',
    'NOT_FOUND',
    'VALIDATION',
    'FILE_TOO_LARGE',
  ];

  const code = known.includes(message) ? message : 'PROCESSING_FAILED';
  const status =
    code === 'NOT_FOUND'
      ? 404
      : code === 'VALIDATION' || code === 'UNSUPPORTED_FORMAT' || code === 'FILE_TOO_LARGE'
        ? 400
        : code === 'AI_UNAVAILABLE'
          ? 503
          : 500;

  res.status(status).json({
    error: userFacingError(code),
    code,
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}
