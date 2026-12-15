import sharp from 'sharp';
import { createConcurrencyLimiter } from '@/lib/load-guard';

let configured = false;

/** Configures libvips memory and thread bounds once to prevent native OOM under bursts. */
export function ensureSharpBounds() {
  if (configured) return;
  configured = true;
  sharp.concurrency(1);
  sharp.cache({ memory: 32, files: 0, items: 20 });
}

// Limits simultaneous multipart upload buffering in RAM (before sharp runs).
export const uploadAdmissionLimiter = createConcurrencyLimiter('Upload admission', 24, 32, 6000);

// Limits simultaneous native libvips sharp decode/encode jobs (~40 MB native RAM each).
export const sharpImageLimiter = createConcurrencyLimiter('Image processor', 4, 20, 8000);

const MAX_COMPRESSED_BYTES = 2 * 1024 * 1024;

/** Compresses and strips EXIF metadata from an uploaded listing/receipt image safely. */
export async function optimizeUploadedWebp(buffer: Buffer, maxInputPixels = 25_000_000): Promise<Buffer> {
  ensureSharpBounds();
  return sharpImageLimiter.run(async () => {
    const pipeline = sharp(buffer, { limitInputPixels: maxInputPixels, failOn: 'error' })
      .rotate()
      .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true });

    let optimized = await pipeline.clone().webp({ quality: 86, effort: 3 }).toBuffer();
    if (optimized.length > 1_500_000) {
      optimized = await pipeline.clone().webp({ quality: 80, effort: 4 }).toBuffer();
    }
    if (optimized.length > MAX_COMPRESSED_BYTES) {
      optimized = await pipeline
        .clone()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 74, effort: 4 })
        .toBuffer();
    }
    if (optimized.length > MAX_COMPRESSED_BYTES) {
      throw new Error('Siqilgan rasm hajmi 2 MB dan oshdi. Kichikroq rasm tanlang.');
    }
    return optimized;
  });
}

/** Normalizes an image for AI Vision analysis (strips EXIF and bounds resolution). */
export async function normalizeVisionImage(buffer: Buffer): Promise<Buffer> {
  ensureSharpBounds();
  return sharpImageLimiter.run(() =>
    sharp(buffer, { limitInputPixels: 20_000_000, failOn: 'error' })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82, effort: 3 })
      .toBuffer()
  );
}
