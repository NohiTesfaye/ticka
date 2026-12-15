import { BadRequestException } from '@nestjs/common';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import sharp from 'sharp';

process.env.UPLOAD_DIR = join(tmpdir(), `tikka-test-${Date.now()}`);
// eslint-disable-next-line import/first
import { UploadsService } from '../src/uploads/uploads.service';

describe('UploadsService (real file-type check + sharp)', () => {
  const svc = new UploadsService();
  const png = () => sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#f97316' } }).png().toBuffer();

  it('accepts a real PNG, re-encodes to a 1200px-wide WebP under a random name', async () => {
    const url = await svc.saveImage(await png());
    expect(url).toMatch(/^\/api\/uploads\/[0-9a-f-]{36}\.webp$/);
    const file = join(process.env.UPLOAD_DIR!, url.split('/').pop()!);
    const meta = await sharp(file).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1200);
    await svc.remove(url);
    await expect(fs.stat(file)).rejects.toThrow();
  });

  it('rejects text pretending to be an image (wrong bytes, fake extension/MIME)', async () => {
    await expect(svc.saveImage(Buffer.from('<?php echo "pwned"; ?>'))).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects SVG (can carry scripts) even though it is "an image"', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>');
    await expect(svc.saveImage(svg)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('cannot be tricked into deleting files outside the upload dir', async () => {
    await expect(svc.remove('/api/uploads/../../etc/passwd')).resolves.toBeUndefined();
    await expect(fs.stat('/etc/passwd')).resolves.toBeTruthy();
  });
});
