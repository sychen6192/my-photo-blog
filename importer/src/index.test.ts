import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { ticketId } from '../../src/lib/ticket.ts';
import { withBucket } from '../../src/sanity/lib/bucket.ts';
import worker, { type Env } from './index.ts';

vi.mock('#gallery', () => ({
  default: { source: { type: 'sanity', projectId: 'project', dataset: 'production' } },
}));

const jpeg = new Uint8Array(
  await sharp({ create: { width: 60, height: 40, channels: 3, background: '#888' } })
    .withExif({ IFD0: { Make: 'FUJIFILM', Model: 'X-T50' } })
    .jpeg()
    .toBuffer(),
);

const files = new Map<string, Uint8Array<ArrayBuffer>>();
/** Just enough of an R2 bucket. It lists two files at a time. */
const env = {
  BUCKET: {
    async list({ prefix = '', cursor = '0' }: R2ListOptions) {
      const keys = [...files.keys()].filter((key) => key.startsWith(prefix));
      const end = Number(cursor) + 2;
      return {
        objects: keys
          .slice(Number(cursor), end)
          .map((key) => ({ key, size: files.get(key)!.length })),
        truncated: end < keys.length,
        cursor: String(end),
      };
    },
    async get(key: string) {
      const file = files.get(key);
      return file ? { arrayBuffer: async () => file.buffer } : null;
    },
    async put(key: string, body: ReadableStream, options: { onlyIf: Headers }) {
      if (options.onlyIf.get('If-None-Match') === '*' && files.has(key)) return null;
      files.set(key, new Uint8Array(await new Response(body).arrayBuffer()));
      return { key };
    },
  },
} as unknown as Env;

/** The documents in Sanity, by ID, with the time they were created. */
const documents = new Map<string, number>();
const editor = {
  create: vi.fn(async ({ _id }: { _id: string }) => documents.set(_id, Date.now())),
  delete: vi.fn(async (id: string) => documents.delete(id)),
};

/** Connects the three: the Studio calls the importer, which looks in Sanity. */
async function network(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const { hostname, pathname } = new URL(request.url);
  if (hostname === 'importer.test') return worker.fetch(request, env);
  const id = pathname.replace('/v2026-06-01/data/doc/production/', '');
  const created = documents.get(id);
  return hostname === 'project.api.sanity.io'
    ? Response.json({
        documents: created ? [{ _id: id, _createdAt: new Date(created).toISOString() }] : [],
      })
    : new Response(null, { status: 404 });
}

const { signal } = new AbortController();
const open = <T>(job: Parameters<typeof withBucket<T>>[3], client = editor) =>
  withBucket(client, 'https://importer.test/', signal, job);

const ask = (path: string, secret?: string, method = 'GET') =>
  worker.fetch(
    new Request(`https://importer.test${path}`, {
      method,
      headers: secret ? { Authorization: `Bearer ${secret}` } : {},
      body: method === 'PUT' ? 'a file' : undefined,
    }),
    env,
  );

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(network));
  for (const key of ['izu/', 'izu/1.JPG', 'izu/notes.txt', 'izu/2.jpg', 'kansai/3.jpg']) {
    files.set(key, jpeg);
  }
  files.set('izu/broken.jpg', new Uint8Array([1, 2, 3]));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  documents.clear();
  files.clear();
});

describe('importer', () => {
  it('shows an editor the photos in a folder', async () => {
    const { length: size } = jpeg;
    expect(await open((bucket) => bucket.list('izu/'))).toEqual([
      { filename: 'izu/1.JPG', size },
      { filename: 'izu/2.jpg', size },
      { filename: 'izu/broken.jpg', size: 3 },
    ]);
  });

  it('reads camera data, and accepts photos without any', async () => {
    await open(async (bucket) => {
      expect(await bucket.read('izu/1.JPG')).toEqual({
        filename: 'izu/1.JPG',
        camera: 'FUJIFILM X-T50',
        width: 60,
        height: 40,
      });
      expect(await bucket.read('izu/broken.jpg')).toEqual({ filename: 'izu/broken.jpg' });
      await expect(bucket.read('izu/none.jpg')).rejects.toThrow('There is no such photo');
    });
  });

  it('stores a photo and answers with its camera data', async () => {
    const photo = await open((bucket) => bucket.upload('tokyo/雷門 1.JPG', new Blob([jpeg])));
    expect(photo).toMatchObject({ filename: 'tokyo/雷門 1.JPG', camera: 'FUJIFILM X-T50' });
    expect(files.get('tokyo/雷門 1.JPG')).toEqual(jpeg);
  });

  it('never replaces a photo', async () => {
    const other = new Blob(['another photo']);
    await expect(open((bucket) => bucket.upload('izu/1.JPG', other))).rejects.toThrow(
      'There is a file of this name already',
    );
    expect(files.get('izu/1.JPG')).toBe(jpeg);
  });

  it('stores nothing but photos in folders', async () => {
    for (const key of ['manifest.json', 'izu/page.html', '1.JPG', '/1.JPG']) {
      await expect(open((bucket) => bucket.upload(key, new Blob([jpeg])))).rejects.toThrow(
        'Not found',
      );
    }
  });

  it('lets nobody else see or change the bucket', async () => {
    const id = await ticketId('secret');
    documents.set(id, Date.now());
    const before = files.size;

    for (const [path, method] of [
      ['/photos?folder=izu/', 'GET'],
      ['/photo?key=izu/1.JPG', 'GET'],
      ['/photo?key=izu/new.JPG', 'PUT'],
    ]) {
      expect((await ask(path, undefined, method)).status).toBe(403);
      expect((await ask(path, 'a guess', method)).status).toBe(403);
      // The ID can be read by anyone, so knowing it must not be enough.
      expect((await ask(path, id, method)).status).toBe(403);
    }
    expect(files.size).toBe(before);
    expect((await ask('/photos?folder=izu/', 'secret')).status).toBe(200);

    documents.set(id, Date.now() - 61 * 60 * 1000);
    expect((await ask('/photos?folder=izu/', 'secret')).status).toBe(403);
  });

  it('lets the Studio call it from another address', async () => {
    const response = await ask('/photo?key=izu/1.JPG', undefined, 'OPTIONS');
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('PUT');
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
  });
});

describe('withBucket', () => {
  it('uses one ticket for a whole job and deletes it, also after a failure', async () => {
    await open(async (bucket) => {
      await bucket.list('izu/');
      await bucket.read('izu/1.JPG');
      expect(documents.size).toBe(1);
    });
    await expect(open(() => Promise.reject(new Error('Stopped')))).rejects.toThrow('Stopped');
    expect(editor.create).toHaveBeenCalledTimes(2);
    expect(documents.size).toBe(0);
  });

  it('does not ask the importer when Sanity turns the editor away', async () => {
    const viewer = { ...editor, create: vi.fn().mockRejectedValue(new Error('No permission')) };
    await expect(open((bucket) => bucket.list('izu/'), viewer)).rejects.toThrow('No permission');
    expect(fetch).not.toHaveBeenCalled();
  });
});
