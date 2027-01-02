import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import gallery from '#gallery';
import { localAlbums, localSite } from './lib/sources/local.ts';
import { sanityAlbums, sanitySite } from './lib/sources/sanity.ts';

const { source } = gallery;

const albums = defineCollection({
  loader: source.type === 'sanity' ? sanityAlbums(source) : localAlbums(source),
  schema: ({ image }) => {
    const photo = z.object({
      /** Last part of the photo's address. Unique within the album. */
      id: z.string(),
      title: z.string().optional(),
      alt: z.string().optional(),
      featured: z.boolean().default(false),
      width: z.number().positive(),
      height: z.number().positive(),
      /** Average colour, shown while the photo loads. */
      color: z.string(),
      /** A few colours that tell most about the photo, the strongest first. */
      colors: z.array(z.string()).default([]),
      camera: z.string().optional(),
      lens: z.string().optional(),
      exif: z.string().optional(),
      takenAt: z.string().optional(),
      /** Where the image is: a file in this repository, or a key on the image host. */
      file: image().optional(),
      key: z.string().optional(),
    });
    return z.object({
      title: z.string(),
      /** Introduction as HTML. */
      intro: z.string().default(''),
      /** `YYYY-MM` or `YYYY-MM-DD`. */
      date: z.string().optional(),
      location: z.string().optional(),
      /** When the album went online, for the feed. */
      published: z.string().optional(),
      /** Newest first on the home page. */
      sortKey: z.string(),
      cover: photo.optional(),
      photos: z.array(photo),
    });
  },
});

/** A single entry, `settings`. */
const site = defineCollection({
  loader:
    source.type === 'sanity' ? sanitySite(source, gallery.site) : localSite(source, gallery.site),
  schema: z.object({
    name: z.string(),
    description: z.string(),
    owner: z.string(),
    locale: z.enum(['en', 'ja', 'zh-TW']),
    theme: z.enum(['dark', 'light']),
    links: z.array(z.object({ label: z.string(), url: z.string() })),
    notice: z.string().optional(),
    request: z.string().optional(),
    /** Text of the About page as HTML. */
    about: z.string(),
  }),
});

export const collections = { albums, site };
