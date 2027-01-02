/** What the pages use: albums in display order, with every image address resolved. */
import { getImage } from 'astro:assets';
import { getCollection, type CollectionEntry } from 'astro:content';
import gallery from '#gallery';
import type { ImageRequest } from './config.ts';
import { SMALL } from './inspect.ts';
import { getSite } from './site.ts';
import { plainText } from './text.ts';

type AlbumData = CollectionEntry<'albums'>['data'];
type PhotoData = AlbumData['photos'][number];

export interface Photo extends Omit<PhotoData, 'file' | 'key' | 'alt'> {
  alt: string;
  /** Page of this photo. */
  href: string;
  src: string;
  srcset?: string;
  /** Largest copy, for zooming in. */
  large: { src: string; width: number; height: number };
  /** JPEG for link previews and feeds. */
  preview: { src: string; width: number; height: number };
}

export interface Album extends Omit<AlbumData, 'photos' | 'cover' | 'sortKey'> {
  slug: string;
  href: string;
  /** The introduction without markup. */
  summary: string;
  photos: Photo[];
  cover?: Photo;
  /** The cover cropped for a phone, where it fills an upright screen. */
  upright?: string;
}

const WIDTHS = [400, 800, 1200, 1600, 2400];
/** Widths and shape of the crops for phones. */
const UPRIGHT = { widths: [720, 1080], ratio: 9 / 16 };

/** Address of one resized copy, from the image host or from Astro's own pipeline. */
async function copy(
  photo: PhotoData,
  { width, height, format = 'auto' }: ImageRequest,
): Promise<string> {
  if (photo.file) {
    const jpeg = format === 'jpeg';
    const image = await getImage({
      src: photo.file,
      width,
      ...(height && { height, fit: 'cover' }),
      format: jpeg ? 'jpeg' : 'webp',
      quality: jpeg ? 85 : 82,
    });
    return image.src;
  }
  if (photo.key && gallery.source.type === 'sanity') {
    return gallery.source.images.url(photo.key, { width, height, format });
  }
  throw new Error(`Photo ${photo.id} has neither a file nor a key`);
}

/** Crops a cover for phones. A wide photo scaled to an upright screen would show few of its pixels. */
async function cropUpright(photo: PhotoData): Promise<string> {
  // See below: the size of a hosted photo may be that of a small copy.
  const limit = photo.width > SMALL ? Math.floor(photo.height * UPRIGHT.ratio) : Infinity;
  const widths = [...new Set(UPRIGHT.widths.map((width) => Math.min(width, limit)))];
  const copies = await Promise.all(
    widths.map(async (width) => {
      const height = Math.round(width / UPRIGHT.ratio);
      return `${await copy(photo, { width, height })} ${width}w`;
    }),
  );
  return copies.join(', ');
}

async function resolvePhoto(photo: PhotoData, slug: string, fallbackAlt: string): Promise<Photo> {
  const { file, key: _key, alt, ...rest } = photo;
  const { width, height } = photo;
  // Without a stored size, a hosted photo was measured on a small copy and its
  // original is larger. Hosts never enlarge, so asking for more is harmless.
  const limit = width > SMALL ? width : Infinity;
  const widths = WIDTHS.filter((w) => w < limit);
  if (widths.length < WIDTHS.length) widths.push(width);

  const copies = await Promise.all(widths.map((width) => copy(photo, { width })));
  const resizable = new Set(copies).size > 1;
  const largest = widths[widths.length - 1];
  const scaled = (w: number) => Math.round((w * height) / width);
  const previewWidth = Math.min(1200, limit);

  return {
    ...rest,
    alt: alt || photo.title || fallbackAlt,
    href: `/albums/${encodeURIComponent(slug)}/${encodeURIComponent(photo.id)}/`,
    src: copies[Math.min(1, copies.length - 1)],
    srcset: resizable ? copies.map((src, i) => `${src} ${widths[i]}w`).join(', ') : undefined,
    large: { src: copies[copies.length - 1], width: largest, height: scaled(largest) },
    preview: {
      src: new URL(await copy(photo, { width: previewWidth, format: 'jpeg' }), gallery.url).href,
      width: previewWidth,
      height: scaled(previewWidth),
    },
  };
}

async function resolveAlbum({ id: slug, data }: CollectionEntry<'albums'>): Promise<Album> {
  const { sortKey: _sortKey, cover, photos: raw, ...rest } = data;
  const { t } = await getSite();
  const photos = await Promise.all(
    raw.map((photo, i) => resolvePhoto(photo, slug, t.photoAlt(data.title, i + 1))),
  );
  const coverIndex = raw.findIndex((photo) => photo.id === cover?.id);
  return {
    ...rest,
    slug,
    href: `/albums/${encodeURIComponent(slug)}/`,
    summary: plainText(data.intro),
    photos,
    cover:
      coverIndex >= 0 ? photos[coverIndex] : cover && (await resolvePhoto(cover, slug, data.title)),
    upright: cover && cover.width > cover.height ? await cropUpright(cover) : undefined,
  };
}

let albums: Promise<Album[]> | undefined;

async function loadAlbums(): Promise<Album[]> {
  const entries = await getCollection('albums');
  entries.sort((a, b) => b.data.sortKey.localeCompare(a.data.sortKey) || a.id.localeCompare(b.id));
  return Promise.all(entries.map(resolveAlbum));
}

/** All albums, newest first. The result is kept for the whole build. */
export function getAlbums(): Promise<Album[]> {
  if (import.meta.env.DEV) return loadAlbums();
  return (albums ??= loadAlbums());
}
