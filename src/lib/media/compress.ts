/**
 * Browser-side photo compression before upload: the long edge is scaled to about 1600 px and JPEG quality is searched
 * so the file lands in 300–500 KB. Re-encoding through a canvas also drops EXIF (GPS, device), so location leaves the
 * phone only as the fields staff chose to keep. Pure helpers are exported for tests.
 */
export const FULL_EDGE = 1600;
export const TARGET_MIN = 300 * 1024;
export const TARGET_MAX = 500 * 1024;
export const MAX_INPUT_BYTES = 25 * 1024 * 1024;

/** Size that fits inside `max` on the long edge, keeping the aspect ratio; never upscales. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  if (width <= 0 || height <= 0) throw new Error('bad size');
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Binary search on JPEG quality for an encoder that returns byte sizes. Returns the highest quality whose output is
 * at most TARGET_MAX (or the lowest tried when even that is larger). At most `steps` encodes.
 */
export async function searchQuality<T extends { size: number }>(
  encode: (q: number) => Promise<T>,
  opts: { min?: number; max?: number; steps?: number; target?: number } = {},
): Promise<{ out: T; quality: number }> {
  let lo = opts.min ?? 0.45;
  let hi = opts.max ?? 0.9;
  const target = opts.target ?? TARGET_MAX;
  let best: { out: T; quality: number } | null = null;
  let first = await encode(hi);
  if (first.size <= target) return { out: first, quality: hi };
  for (let i = 0; i < (opts.steps ?? 5); i++) {
    const q = Math.round(((lo + hi) / 2) * 100) / 100;
    const out = await encode(q);
    if (out.size <= target) {
      best = { out, quality: q };
      lo = q;
    } else hi = q;
  }
  if (best) return best;
  first = await encode(lo);
  return { out: first, quality: lo };
}

export type CompressedPhoto = { full: Blob; thumb: Blob; width: number; height: number; quality: number };

/** Draw a bitmap at a size and encode as JPEG (browser only). */
export async function encodeJpeg(source: ImageBitmap, width: number, height: number, quality: number): Promise<Blob> {
  const canvas =
    typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error('canvas');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: 'image/jpeg', quality });
  return new Promise((resolve, reject) => (canvas as HTMLCanvasElement).toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', quality));
}

/** Full image (~1600 px, 300–500 KB) and 400 px thumbnail from a picked file. Orientation is applied by the browser. */
export async function compressPhoto(file: Blob): Promise<CompressedPhoto> {
  if (file.size > MAX_INPUT_BYTES) throw new Error('tooLarge');
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const size = fitWithin(bitmap.width, bitmap.height, FULL_EDGE);
    const { out, quality } = await searchQuality((q) => encodeJpeg(bitmap, size.width, size.height, q));
    const { makeThumbnail } = await import('./thumbnail');
    const thumb = await makeThumbnail(bitmap);
    return { full: out, thumb, width: size.width, height: size.height, quality };
  } finally {
    bitmap.close();
  }
}
