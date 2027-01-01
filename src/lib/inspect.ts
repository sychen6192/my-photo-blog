/** Reads what the layout needs from an album's images: shapes, colours and the frame strip. */
import type { LoaderContext } from 'astro/loaders';
import sharp from 'sharp';

export interface ImageInfo {
  /** Size as displayed, after applying the orientation flag. */
  width: number;
  height: number;
  /** Average colour, shown while the photo loads. */
  color: string;
}

export interface AlbumImages {
  photos: ImageInfo[];
  /** One slice per photo, side by side in album order. WebP as base64. */
  strip: string;
}

export interface ImageFile {
  /** Changes when the file changes. */
  version: string;
  /** Name used in warnings. */
  name: string;
  load: () => Promise<Buffer>;
}

// The strip is 18 times as wide as it is tall, which is its shape on a phone.
// Wider screens show a thinner band from the middle, so nothing is stretched.
const STRIP = { width: 1920, height: 107 };
/** Width of the copy that is measured when a photo's own size is unknown. */
export const SMALL = 400;
const UNKNOWN: ImageInfo = { width: 3, height: 2, color: '#808080' };
const PARALLEL = 8;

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

async function inspect(file: Buffer): Promise<ImageInfo & { small: Buffer }> {
  const { width, height, autoOrient } = await sharp(file, { failOn: 'none' }).metadata();
  const small = await sharp(file, { failOn: 'none' })
    .rotate()
    .toColourspace('srgb')
    .flatten({ background: UNKNOWN.color })
    .resize({ width: SMALL, withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer();
  const rgb = await sharp(small).resize(1, 1, { fit: 'fill' }).raw().toBuffer();
  return {
    width: autoOrient?.width ?? width,
    height: autoOrient?.height ?? height,
    color: `#${rgb.subarray(0, 3).toString('hex')}`,
    small,
  };
}

async function joinStrip(photos: Buffer[]): Promise<Buffer> {
  const cell = Math.max(4, Math.round(STRIP.width / photos.length));
  const slices = await Promise.all(
    photos.map((photo) => sharp(photo).resize(cell, STRIP.height, { fit: 'cover' }).toBuffer()),
  );
  return sharp({
    create: {
      width: cell * photos.length,
      height: STRIP.height,
      channels: 3,
      background: UNKNOWN.color,
    },
  })
    .composite(slices.map((input, i) => ({ input, left: i * cell, top: 0 })))
    .webp({ quality: 76 })
    .toBuffer();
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
): Promise<AlbumImages> {
  const digest = generateDigest(files.map((file) => file.version).join('\n'));
  const cached = meta.get(`images:${album}`);
  if (cached) {
    const { digest: known, ...images } = JSON.parse(cached) as AlbumImages & { digest: string };
    if (known === digest) return images;
  }

  const placeholder = await sharp({
    create: { width: 30, height: 20, channels: 3, background: UNKNOWN.color },
  })
    .jpeg()
    .toBuffer();
  let complete = true;
  const inspected = await mapLimit(files, PARALLEL, async (file) => {
    try {
      return await inspect(await file.load());
    } catch (error) {
      complete = false;
      logger.warn(
        `${album}: could not read ${file.name} (${error instanceof Error ? error.message : error})`,
      );
      return { ...UNKNOWN, small: placeholder };
    }
  });

  const images: AlbumImages = {
    photos: inspected.map(({ width, height, color }) => ({ width, height, color })),
    strip: inspected.length
      ? (await joinStrip(inspected.map((i) => i.small))).toString('base64')
      : '',
  };
  if (complete) meta.set(`images:${album}`, JSON.stringify({ digest, ...images }));
  return images;
}
