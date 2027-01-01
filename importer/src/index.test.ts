import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import worker, { type Env } from './index.ts';

const jpeg = await sharp({ create: { width: 60, height: 40, channels: 3, background: '#888' } })
  .withExif({ IFD0: { Make: 'FUJIFILM', Model: 'X-T50' } })
  .jpeg()
  .toBuffer();

/** Just enough of an R2 bucket: two pages of results, and one unreadable file. */
function fakeBucket(files: Record<string, Buffer | 'broken'>): R2Bucket {
  const keys = Object.keys(files);
  return {
    async list({ prefix = '', cursor }: R2ListOptions) {
      const matching = keys.filter((key) => key.startsWith(prefix));
      const half = Math.ceil(matching.length / 2);
      return cursor
        ? { objects: matching.slice(half).map((key) => ({ key })), truncated: false }
        : {
            objects: matching.slice(0, half).map((key) => ({ key })),
            truncated: true,
            cursor: 'more',
          };
    },
    async get(key: string) {
      const file = files[key];
      if (file === 'broken') throw new Error('unreadable');
      return { arrayBuffer: async () => new Uint8Array(file).buffer };
    },
  } as unknown as R2Bucket;
}

const env: Env = {
  BUCKET: fakeBucket({
    'izu/': jpeg,
    'izu/10.JPG': jpeg,
    'izu/2.jpg': jpeg,
    'izu/broken.jpg': 'broken',
    'izu/notes.txt': jpeg,
    'kansai/1.jpg': jpeg,
  }),
};
const call = (path: string, init?: RequestInit, settings = env) =>
  worker.fetch(new Request(`https://importer.test${path}`, init), settings);

describe('importer', () => {
  it('lists the photos of one folder in natural order with their camera data', async () => {
    const { photos } = (await (await call('/import?prefix=izu/')).json()) as { photos: object[] };
    expect(photos).toEqual([
      { filename: 'izu/2.jpg', camera: 'FUJIFILM X-T50', width: 60, height: 40 },
      { filename: 'izu/10.JPG', camera: 'FUJIFILM X-T50', width: 60, height: 40 },
      { filename: 'izu/broken.jpg' },
    ]);
  });

  it('explains what is missing', async () => {
    expect((await call('/import')).status).toBe(400);
    expect((await call('/')).status).toBe(404);
  });

  it('answers any origin unless a list is set', async () => {
    const allow = async (origin: string, ALLOWED_ORIGINS?: string) =>
      (
        await call(
          '/import?prefix=izu/',
          { headers: { Origin: origin } },
          { ...env, ALLOWED_ORIGINS },
        )
      ).headers.get('Access-Control-Allow-Origin');
    expect(await allow('https://a.example')).toBe('*');
    expect(await allow('https://a.example', 'https://a.example, https://b.example')).toBe(
      'https://a.example',
    );
    expect(await allow('https://evil.example', 'https://a.example')).toBe('https://a.example');
  });
});
