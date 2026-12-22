import { encodeJpeg, fitWithin } from './compress';

/** 400 px thumbnail used by the gallery and, for consented photos without children, by the AI description. */
export const THUMB_EDGE = 400;
export const THUMB_QUALITY = 0.72;

export async function makeThumbnail(bitmap: ImageBitmap): Promise<Blob> {
  const size = fitWithin(bitmap.width, bitmap.height, THUMB_EDGE);
  return encodeJpeg(bitmap, size.width, size.height, THUMB_QUALITY);
}
