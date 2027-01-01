/** Loads albums and site settings from Sanity. The photos themselves stay on the image host. */
import { toHTML } from '@portabletext/to-html';
import type { Loader } from 'astro/loaders';
import type { SanitySource, SiteSettings } from '../config.ts';
import { inspectAlbum, SMALL, type ImageFile } from '../inspect.ts';
import { photoId, uniqueIds } from '../text.ts';

interface SanityPhoto {
  filename: string;
  title?: string | null;
  camera?: string | null;
  lens?: string | null;
  exif?: string | null;
  takenAt?: string | null;
  featured?: boolean | null;
  width?: number | null;
  height?: number | null;
}

interface SanityAlbum {
  slug: string;
  title: string;
  createdAt: string;
  description?: Parameters<typeof toHTML>[0] | null;
  date?: string | null;
  location?: string | null;
  coverImage?: string | null;
  photos: SanityPhoto[];
}

type SanitySettings = { [K in keyof SiteSettings]?: SiteSettings[K] | null } & {
  about?: Parameters<typeof toHTML>[0] | null;
};

const SETTINGS = `*[_id == "siteSettings"][0]{
  name, description, owner, locale, wall, about, notice, request,
  "links": links[defined(label) && defined(url)]{ label, url }
}`;

const ALBUMS = `*[_type == "album" && defined(slug.current)]{
  "slug": slug.current,
  title,
  "createdAt": _createdAt,
  description,
  date,
  location,
  coverImage,
  "photos": coalesce(photos[defined(filename)]{
    filename, title, camera, lens, exif, takenAt, featured, width, height
  }, [])
}`;

/** Fetches a URL, trying again after a network error or a server error. */
async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
      if (response.status < 500 || attempt === 3) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      if (attempt === 3 || (error instanceof Error && /^HTTP [34]/.test(error.message)))
        throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 500));
  }
}

async function query<T>({ projectId, dataset }: SanitySource, groq: string): Promise<T> {
  const url = `https://${projectId}.api.sanity.io/v2026-06-01/data/query/${dataset}?perspective=published&query=${encodeURIComponent(groq)}`;
  try {
    const { result } = (await (await get(url)).json()) as { result: T };
    return result;
  } catch (error) {
    throw new Error(
      `Could not load content from Sanity project ${projectId}, dataset ${dataset}: ${error instanceof Error ? error.message : error}`,
    );
  }
}

/** Sanity returns null for empty fields; the schema expects them to be absent. */
function present<T extends object>(fields: T): { [K in keyof T]?: NonNullable<T[K]> } {
  return Object.fromEntries(
    Object.entries(fields).filter(
      ([, value]) => value !== null && value !== undefined && value !== '',
    ),
  ) as { [K in keyof T]?: NonNullable<T[K]> };
}

export function sanityAlbums(source: SanitySource): Loader {
  return {
    name: 'sanity-albums',
    async load(context) {
      const { store, parseData, logger } = context;
      const albums = await query<SanityAlbum[]>(source, ALBUMS);
      store.clear();

      for (const album of albums) {
        const keys = album.photos.map((photo) => photo.filename);
        const coverKey = album.coverImage || keys[0];
        const extraCover = coverKey && !keys.includes(coverKey) ? [coverKey] : [];

        // A small copy has the shape of the original and costs the host little.
        const files = [...keys, ...extraCover].map((key): ImageFile => {
          const url = source.images.url(key, { width: SMALL, format: 'jpeg' });
          return {
            name: key,
            version: url,
            load: async () => Buffer.from(await (await get(url)).arrayBuffer()),
          };
        });
        const images = await inspectAlbum(album.slug, files.slice(0, keys.length), context);
        const coverImages = extraCover.length
          ? await inspectAlbum(`${album.slug}/cover`, files.slice(keys.length), context)
          : undefined;

        const ids = uniqueIds(keys.map(photoId));
        const photos = album.photos.map((photo, i) => {
          const { filename, width, height, ...rest } = photo;
          // Sizes stored by the importer are exact; the small copy is rounded to whole pixels.
          const size = width && height ? { width, height } : undefined;
          return { ...present(rest), ...images.photos[i], ...size, id: ids[i], key: filename };
        });

        const data = {
          ...present({ title: album.title, date: album.date, location: album.location }),
          intro: album.description ? toHTML(album.description) : '',
          published: album.createdAt,
          sortKey: album.date || album.createdAt,
          cover: coverImages
            ? { ...coverImages.photos[0], id: 'cover', key: coverKey }
            : photos.find((photo) => photo.key === coverKey),
          photos,
          strip: images.strip,
        };
        store.set({ id: album.slug, data: await parseData({ id: album.slug, data }) });
      }
      logger.info(`Loaded ${albums.length} albums from Sanity`);
    },
  };
}

/** Settings published in the Studio, field by field on top of the ones in gallery.config.ts. */
export function sanitySite(source: SanitySource, defaults: SiteSettings): Loader {
  return {
    name: 'sanity-site',
    async load({ store, parseData, logger }) {
      const settings = await query<SanitySettings | null>(source, SETTINGS);
      if (!settings) logger.info('No site settings in Sanity yet, using gallery.config.ts');
      const { about, ...fields } = settings ?? {};
      const data = { ...defaults, ...present(fields), about: about ? toHTML(about) : '' };
      store.clear();
      store.set({ id: 'settings', data: await parseData({ id: 'settings', data }) });
    },
  };
}
