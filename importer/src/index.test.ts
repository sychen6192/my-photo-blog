import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { ticketId } from '../../src/lib/ticket.ts';
import { importFolder } from '../../src/sanity/lib/importFolder.ts';
import worker, { type Env } from './index.ts';

vi.mock('#gallery', () => ({
  default: { source: { type: 'sanity', projectId: 'project', dataset: 'production' } },
}));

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

const ask = (path: string, secret?: string) =>
  worker.fetch(new Request(`https://importer.test${path}`, { method: 'POST', body: secret }), env);

beforeEach(() => vi.stubGlobal('fetch', vi.fn(network)));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  documents.clear();
});

describe('importer', () => {
  it('gives an editor the photos of one folder, in natural order with their camera data', async () => {
    expect(await importFolder(editor, 'https://importer.test/', 'izu/')).toEqual([
      { filename: 'izu/2.jpg', camera: 'FUJIFILM X-T50', width: 60, height: 40 },
      { filename: 'izu/10.JPG', camera: 'FUJIFILM X-T50', width: 60, height: 40 },
      { filename: 'izu/broken.jpg' },
    ]);
    expect(editor.create).toHaveBeenCalledOnce();
    expect(documents.size).toBe(0);
  });

  it('tells nobody else what is in the bucket', async () => {
    const id = await ticketId('secret');
    documents.set(id, Date.now());

    expect((await ask('/import?prefix=izu/')).status).toBe(403);
    expect((await ask('/import?prefix=izu/', 'a guess')).status).toBe(403);
    // The ID can be read by anyone, so knowing it must not be enough.
    expect((await ask('/import?prefix=izu/', id)).status).toBe(403);
    expect((await ask('/import?prefix=izu/', 'secret')).status).toBe(200);

    documents.set(id, Date.now() - 6 * 60 * 1000);
    expect((await ask('/import?prefix=izu/', 'secret')).status).toBe(403);
  });

  it('asks the importer nothing when Sanity turns the editor away', async () => {
    const viewer = { ...editor, create: async () => Promise.reject(new Error('No permission')) };
    await expect(importFolder(viewer, 'https://importer.test', 'izu/')).rejects.toThrow(
      'No permission',
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('explains what is missing', async () => {
    expect((await ask('/import', 'secret')).status).toBe(400);
    expect((await ask('/', 'secret')).status).toBe(404);
    await expect(importFolder(editor, 'https://importer.test/wrong', 'izu/')).rejects.toThrow(
      'Not found',
    );
    expect(documents.size).toBe(0);
  });
});
