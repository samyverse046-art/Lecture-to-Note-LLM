import multer from 'multer';
import path from 'path';
import { config } from '../config';
import { isSupportedExtension, sanitizeFilename } from '../utils/helpers';
import { buildStoredFilename } from '../services/processing/ProcessingPipeline';

const disk = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.tempUploadDir),
  filename: (_req, file, cb) => {
    const safe = sanitizeFilename(file.originalname);
    cb(null, buildStoredFilename(safe));
  },
});

function fileFilter(
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) {
  if (!isSupportedExtension(file.originalname)) {
    cb(new Error('UNSUPPORTED_FORMAT'));
    return;
  }
  cb(null, true);
}

export const uploadMiddleware = multer({
  storage: disk,
  fileFilter,
  limits: {
    fileSize: config.maxFileSizeMb * 1024 * 1024,
    files: 10,
  },
});

export function absoluteUploadPath(filename: string): string {
  return path.join(config.tempUploadDir, filename);
}
