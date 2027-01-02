/** The R2 bucket as the Studio sees it, through the site's own Worker (worker/index.ts). */
import { ticketId } from '../../lib/ticket';
import type { ImportedPhoto } from './photoPatches';

/** What the editor's own Sanity client has to do here. */
interface EditorClient {
  create(document: { _id: string; _type: string }): Promise<unknown>;
  delete(id: string): Promise<unknown>;
}

export interface StoredFile {
  filename: string;
  /** Bytes of the file the photo was made from. */
  size: number;
}

export interface Bucket {
  /** The photos in a folder. */
  list(folder: string): Promise<StoredFile[]>;
  /** Camera data of a photo that is there already. */
  read(filename: string): Promise<ImportedPhoto>;
  /** Stores a photo made from a file of `original` bytes. Fails when the name is taken. */
  upload(filename: string, photo: Blob, original: number): Promise<unknown>;
}

/** Opens the bucket to an editor for as long as a job takes. */
export async function withBucket<T>(
  client: EditorClient,
  signal: AbortSignal,
  job: (bucket: Bucket) => Promise<T>,
): Promise<T> {
  const secret = crypto.randomUUID();
  const _id = await ticketId(secret);

  async function ask<A>(path: string, query: Record<string, string>, init?: RequestInit) {
    const headers = { Authorization: `Bearer ${secret}` };
    const url = `/api/${path}?${new URLSearchParams(query)}`;
    const response = await fetch(url, { ...init, headers, signal });
    const body = (await response.json().catch(() => ({}))) as A & { error?: string };
    if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
    return body;
  }

  await client.create({ _id, _type: 'importTicket' });
  try {
    return await job({
      list: async (folder) => (await ask<{ photos: StoredFile[] }>('photos', { folder })).photos,
      read: (key) => ask<ImportedPhoto>('photo', { key }),
      upload: (key, photo, original) =>
        ask('photo', { key, original: String(original) }, { method: 'PUT', body: photo }),
    });
  } finally {
    // It expires anyway, so a failure here is no reason to lose the result.
    await client.delete(_id).catch(() => undefined);
  }
}
