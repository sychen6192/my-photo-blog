import type { LoaderContext } from 'astro/loaders';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cloudflareImages, sanity, type SiteSettings } from '../config.ts';
import { sanityAlbums, sanitySite } from './sanity.ts';

const source = sanity({
  projectId: 'abc',
  dataset: 'production',
  images: cloudflareImages('https://assets.test'),
});
const defaults: SiteSettings = {
  name: 'From the file',
  description: 'File description',
  owner: 'Owner',
  locale: 'ja',
  wall: 'dark',
  links: [],
};
const wide = await sharp({
  create: { width: 480, height: 320, channels: 3, background: '#c03020' },
})
  .jpeg()
  .toBuffer();

/** Answers the query with `result`, and every image except those named `missing` with a photo. */
function online(result: unknown) {
  const fetched: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.startsWith('https://abc.api.sanity.io/')) return Response.json({ result });
    fetched.push(url);
    return url.includes('missing')
      ? new Response('', { status: 404 })
      : new Response(new Uint8Array(wide));
  });
  return fetched;
}

/** Runs a loader the way Astro does and returns what it stored. */
async function load(loader: { load: (context: LoaderContext) => Promise<void> }) {
  const entries = new Map<string, Record<string, any>>();
  const meta = new Map<string, string>();
  const warnings: string[] = [];
  const context = {
    store: {
      clear: () => entries.clear(),
      set: ({ id, data }: { id: string; data: Record<string, unknown> }) => entries.set(id, data),
    },
    meta,
    logger: { info() {}, warn: (text: string) => warnings.push(text) },
    parseData: async ({ data }: { data: unknown }) => data,
    generateDigest: (text: string) => text,
  } as unknown as LoaderContext;
  await loader.load(context);
  return { entries, warnings, again: () => loader.load(context) };
}

afterEach(() => vi.unstubAllGlobals());

describe('sanitySite', () => {
  it('uses gallery.config.ts until settings are published', async () => {
    online(null);
    const { entries } = await load(sanitySite(source, defaults));
    expect(entries.get('settings')).toEqual({ ...defaults, about: '' });
  });

  it('prefers what the Studio says, field by field', async () => {
    online({
      name: 'From the Studio',
      description: '',
      owner: null,
      locale: 'zh-TW',
      links: [{ label: 'Threads', url: 'https://threads.test' }],
      about: [{ _type: 'block', children: [{ _type: 'span', text: 'Salt & <b>sand</b>' }] }],
    });
    const { entries } = await load(sanitySite(source, defaults));
    expect(entries.get('settings')).toEqual({
      name: 'From the Studio',
      description: 'File description',
      owner: 'Owner',
      locale: 'zh-TW',
      wall: 'dark',
      links: [{ label: 'Threads', url: 'https://threads.test' }],
      about: '<p>Salt &amp; &lt;b&gt;sand&lt;/b&gt;</p>',
    });
  });

  it('says which project failed when Sanity cannot be reached', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 401 }));
    await expect(load(sanitySite(source, defaults))).rejects.toThrow(/project abc.*HTTP 401/);
  });
});

describe('sanityAlbums', () => {
  const album = {
    slug: 'izu',
    title: '伊豆行',
    createdAt: '2026-06-04T15:05:55Z',
    date: null,
    coverImage: 'izu/B.JPG',
    photos: [
      { filename: 'izu/A.JPG', title: 'First', featured: null },
      { filename: 'izu/B.JPG', title: null, width: 7728, height: 5152 },
      { filename: 'izu/more/A.JPG' },
    ],
  };

  it('measures photos once and gives each its own address', async () => {
    const fetched = online([album]);
    const { entries, again } = await load(sanityAlbums(source));
    const izu = entries.get('izu')!;
    expect(izu.photos).toMatchObject([
      { id: 'a', title: 'First', width: 480, height: 320, key: 'izu/A.JPG' },
      { id: 'b', width: 7728, height: 5152 },
      { id: 'a-2' },
    ]);
    expect(izu.photos[0].color).toMatch(/^#[bc]\w3\w2\w$/);
    expect(izu.cover.id).toBe('b');
    expect(izu.strip).not.toBe('');
    expect(fetched).toHaveLength(3);

    await again();
    expect(fetched).toHaveLength(3);
  });

  it('accepts a cover that is not one of the photos', async () => {
    online([{ ...album, coverImage: 'covers/izu.jpg' }]);
    const { entries } = await load(sanityAlbums(source));
    expect(entries.get('izu')!.cover).toMatchObject({ id: 'cover', key: 'covers/izu.jpg' });
  });

  it('keeps going when a file is missing, and says which one', async () => {
    online([{ ...album, photos: [{ filename: 'izu/missing.JPG' }, ...album.photos] }]);
    const { entries, warnings } = await load(sanityAlbums(source));
    expect(entries.get('izu')!.photos).toHaveLength(4);
    expect(warnings).toEqual([expect.stringContaining('izu/missing.JPG')]);
  });
});
