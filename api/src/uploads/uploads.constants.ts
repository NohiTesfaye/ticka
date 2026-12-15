import { UnsupportedMediaTypeException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { memoryStorage } from 'multer';
import { join } from 'path';

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? join(process.cwd(), 'uploads');
export const PUBLIC_UPLOAD_PREFIX = '/api/uploads/';
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_FORMATS = ['jpeg', 'png', 'webp']; // what sharp reports after reading the REAL bytes
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Layer 1 of upload safety (cheap, runs while the file streams in):
 *  - hard size limit  -> Multer aborts and Nest answers 413
 *  - declared MIME type must look like an image
 * The client controls both the filename and the MIME type, so this layer alone is NOT trusted;
 * UploadsService does the real check (layer 2) on the actual bytes.
 */
export const imageUploadOptions: MulterOptions = {
  storage: memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) =>
    ALLOWED_MIME.includes(file.mimetype)
      ? cb(null, true)
      : cb(new UnsupportedMediaTypeException('Only JPEG, PNG or WebP images are allowed'), false),
};
