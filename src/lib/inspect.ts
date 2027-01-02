/** Reads what the pages need from an album's images: their shapes and colours. */
import type { LoaderContext } from 'astro/loaders';
import sharp from 'sharp';

export interface ImageInfo {
  /** Size as displayed, after applying the orientation flag. */
  width: number;
  height: number;
  /** Average colour, shown while the photo loads. */
  color: string;
  /** The photo on a few pixels, as a data address. Its colours light the top of the home page. */
  blur?: string;
}

export interface ImageFile {
  /** Changes when the file changes. */
  version: string;
  /** Name used in warnings. */
  name: string;
  load: () => Promise<Buffer>;
}

/** Width of the copy that is measured when a photo's own size is unknown. */
export const SMALL = 400;
const UNKNOWN: ImageInfo = { width: 3, height: 2, color: '#808080' };
const PARALLEL = 8;
/** Raise this when `inspect` returns something new, so that remembered photos are read again. */
const EDITION = 2;

/** Runs a job per item, a few at a time. */
async function mapLimit<T, R>(
  items: T[],
  limit: number,
  job: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await job(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function inspect(file: Buffer): Promise<ImageInfo> {
  const image = sharp(file, { failOn: 'none' });
  const { width, height, autoOrient } = await image.metadata();
  const opaque = image.autoOrient().toColourspace('srgb').flatten({ background: UNKNOWN.color });
  const [rgb, blur] = await Promise.all([
    opaque.clone().resize(1, 1, { fit: 'fill' }).raw().toBuffer(),
    opaque.clone().resize(16, 16, { fit: 'inside' }).webp({ quality: 50 }).toBuffer(),
  ]);
  return {
    width: autoOrient?.width ?? width,
    height: autoOrient?.height ?? height,
    color: `#${rgb.subarray(0, 3).toString('hex')}`,
    blur: `data:image/webp;base64,${blur.toString('base64')}`,
  };
}

/**
 * Inspects an album's photos and remembers the result until a photo is added,
 * removed or replaced. A photo that fails to load gets a 3:2 grey stand-in, so
 * one broken file does not stop the build.
 */
export async function inspectAlbum(
  album: string,
  files: ImageFile[],
  { meta, logger, generateDigest }: Pick<LoaderContext, 'meta' | 'logger' | 'generateDigest'>,
): Promise<ImageInfo[]> {
  const digest = generateDigest([EDITION, ...files.map((file) => file.version)].join('\n'));
  const cached = meta.get(`images:${album}`);
  if (cached) {
    const known = JSON.parse(cached) as { digest: string; images: ImageInfo[] };
    if (known.digest === digest) return known.images;
  }

  let complete = true;
  const images = await mapLimit(files, PARALLEL, async (file) => {
    try {
      return await inspect(await file.load());
    } catch (error) {
      complete = false;
      logger.warn(
        `${album}: could not read ${file.name} (${error instanceof Error ? error.message : error})`,
      );
      return UNKNOWN;
    }
  });
  if (complete) meta.set(`images:${album}`, JSON.stringify({ digest, images }));
  return images;
}
