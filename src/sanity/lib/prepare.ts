/**
 * Prepares a photo in the browser.
 *
 * Anyone can download what lies in the bucket, so originals never go there. A copy does: large
 * enough for every size the site shows, and without what cameras and phones write into their
 * files, such as the place.
 */
import { readExif, type ExifFields } from '../../lib/exif';

/** Camera data sits at the start of a JPEG. */
const HEADER_BYTES = 128 * 1024;
const QUALITY = 0.92;

/** Width and height after scaling down to `longest` pixels on the longer side. */
export function fit(width: number, height: number, longest: number) {
  const scale = Math.min(1, longest / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** What a file says about the photo, with the size its copy has. */
export async function readPhoto(file: File, longest: number): Promise<ExifFields> {
  const header = await file.slice(0, HEADER_BYTES).arrayBuffer();
  // A file without readable camera data still belongs in the album.
  const details: ExifFields = await readExif(header).catch(() => ({}));
  const { width, height } = details;
  return width && height ? { ...details, ...fit(width, height, longest) } : details;
}

/** The copy that goes online. */
export async function shrink(file: File, longest: number): Promise<Blob> {
  // Turned the right way up already, whatever the file says about its orientation.
  const image = await createImageBitmap(file);
  try {
    const { width, height } = fit(image.width, image.height, longest);
    // Someone has chosen the size of this one. Saving it again would only cost quality.
    if (width === image.width) return file;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);
    return await canvas.convertToBlob({ type: 'image/jpeg', quality: QUALITY });
  } finally {
    image.close();
  }
}

/** Makes calls wait for each other: opening a photo of 40 megapixels takes 160 MB of memory. */
export function oneAtATime<A extends unknown[], R>(
  run: (...args: A) => Promise<R>,
): (...args: A) => Promise<R> {
  let last: Promise<unknown> = Promise.resolve();
  return (...args) => {
    const next = last.then(() => run(...args));
    last = next.catch(() => undefined);
    return next;
  };
}
