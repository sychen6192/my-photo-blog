/** What the pages use: albums in display order, with every image address resolved. */
import { getImage } from 'astro:assets';
import { getCollection, type CollectionEntry } from 'astro:content';
import gallery from '#gallery';
import type { ImageRequest } from './config.ts';
import { exposure } from './exif.ts';
import { shortDate } from './i18n.ts';
import { SMALL } from './inspect.ts';
import { getSite } from './site.ts';
import { plainText } from './text.ts';

type AlbumData = CollectionEntry<'albums'>['data'];
type PhotoData = AlbumData['photos'][number];

export interface Photo extends Omit<PhotoData, 'file' | 'key' | 'alt' | 'exif'> {
  alt: string;
  /** What a page calls it: its title, or else its place in the album. */
  heading: string;
  /** Width divided by height. */
  ratio: number;
  /** Focal length, aperture, shutter speed and ISO, ready to display. */
  exposure: string[];
  /** The day it was taken, like `2026.12.23`. */
  day?: string;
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
  /** Its date as the pages show it, like `2026.12`. */
  month?: string;
  photos: Photo[];
  cover?: Photo;
}

const WIDTHS = [400, 800, 1200, 1600, 2400];

/** Address of one resized copy, from the image host or from Astro's own pipeline. */
async function copy(photo: PhotoData, { width, format = 'auto' }: ImageRequest): Promise<string> {
  if (photo.file) {
    const jpeg = format === 'jpeg';
    const image = await getImage({
      src: photo.file,
      width,
      format: jpeg ? 'jpeg' : 'webp',
      quality: jpeg ? 85 : 82,
    });
    return image.src;
  }
  if (photo.key && gallery.source.type === 'sanity') {
    return gallery.source.images.url(photo.key, { width, format });
  }
  throw new Error(`Photo ${photo.id} has neither a file nor a key`);
}

async function resolvePhoto(photo: PhotoData, slug: string, fallbackAlt: string): Promise<Photo> {
  const { file, key: _key, alt, exif: _exif, ...rest } = photo;
  const { width, height, takenAt } = photo;
  const { t } = await getSite();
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
    heading: photo.title || fallbackAlt,
    ratio: +(width / height).toFixed(4),
    exposure: exposure(photo, t.equivalent),
    day: takenAt && shortDate(takenAt, 'day'),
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
    month: data.date && shortDate(data.date, 'month'),
    photos,
    cover:
      coverIndex >= 0 ? photos[coverIndex] : cover && (await resolvePhoto(cover, slug, data.title)),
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

/** The titles of all photos in one text, for the typeface they are set in. */
export async function getTitles(): Promise<string> {
  const photos = (await getAlbums()).flatMap((album) => album.photos);
  return photos.map((photo) => photo.heading).join('');
}
