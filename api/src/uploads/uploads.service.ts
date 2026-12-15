import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { basename, join } from 'path';
import sharp from 'sharp';
import { ALLOWED_FORMATS, PUBLIC_UPLOAD_PREFIX, UPLOAD_DIR } from './uploads.constants';

const MAX_INPUT_PIXELS = 25_000_000; // blocks "decompression bomb" images (tiny file, gigantic canvas)

@Injectable()
export class UploadsService {
  private readonly log = new Logger(UploadsService.name);

  /**
   * Layer 2: don't trust filename or MIME type. Ask sharp what the bytes REALLY are.
   * Then re-encode to a resized WebP under a random name. Re-encoding throws away
   * anything hidden in the file (EXIF/GPS, scripts, polyglot tricks).
   * Returns the public URL path.
   */
  async saveImage(buffer: Buffer): Promise<string> {
    const format = await this.detectFormat(buffer);
    if (!format || !ALLOWED_FORMATS.includes(format)) {
      throw new BadRequestException(`Not a supported image (detected: ${format ?? 'unknown'}). Use JPEG, PNG or WebP.`);
    }

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const filename = `${randomUUID()}.webp`; // never use the client's filename (path traversal, overwrites)
    try {
      await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS })
        .rotate() // apply EXIF orientation, then metadata is dropped on output
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(join(UPLOAD_DIR, filename)); // sharp runs in libuv's thread pool: the event loop is not blocked
    } catch (err) {
      this.log.warn(`image processing failed: ${(err as Error).message}`);
      throw new BadRequestException('Could not process this image (too large or corrupt)');
    }
    return PUBLIC_UPLOAD_PREFIX + filename;
  }

  /** Delete a previously saved file. basename() makes path traversal impossible. */
  async remove(publicUrl: string | null | undefined) {
    if (!publicUrl?.startsWith(PUBLIC_UPLOAD_PREFIX)) return;
    await fs.unlink(join(UPLOAD_DIR, basename(publicUrl))).catch(() => undefined);
  }

  private async detectFormat(buffer: Buffer): Promise<string | undefined> {
    try {
      return (await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata()).format;
    } catch {
      return undefined; // sharp could not parse it => not an image
    }
  }
}
