/** The R2 bucket as the Studio sees it, through the importer Worker. */
import { ticketId } from '../../lib/ticket';
import type { ImportedPhoto } from './photoPatches';

/** What the editor's own Sanity client has to do here. */
interface EditorClient {
  create(document: { _id: string; _type: string }): Promise<unknown>;
  delete(id: string): Promise<unknown>;
}

export interface StoredFile {
  filename: string;
  /** In bytes. */
  size: number;
}

export interface Bucket {
  /** Names and sizes of the photos in a folder. */
  list(folder: string): Promise<StoredFile[]>;
  /** Camera data of a photo that is there already. */
  read(filename: string): Promise<ImportedPhoto>;
  /** Stores a photo. Fails when there is a file of that name. */
  upload(filename: string, file: Blob): Promise<ImportedPhoto>;
}

/** Opens the bucket to an editor for as long as a job takes. */
export async function withBucket<T>(
  client: EditorClient,
  importer: string,
  signal: AbortSignal,
  job: (bucket: Bucket) => Promise<T>,
): Promise<T> {
  const secret = crypto.randomUUID();
  const _id = await ticketId(secret);

  async function ask<A>(path: string, value: string, init?: RequestInit): Promise<A> {
    const url = `${importer.replace(/\/+$/, '')}/${path}=${encodeURIComponent(value)}`;
    const headers = { Authorization: `Bearer ${secret}` };
    const response = await fetch(url, { ...init, headers, signal });
    const body = (await response.json().catch(() => ({}))) as A & { error?: string };
    if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
    return body;
  }

  await client.create({ _id, _type: 'importTicket' });
  try {
    return await job({
      list: async (folder) => (await ask<{ photos: StoredFile[] }>('photos?folder', folder)).photos,
      read: (filename) => ask('photo?key', filename),
      upload: (filename, file) => ask('photo?key', filename, { method: 'PUT', body: file }),
    });
  } finally {
    // It expires anyway, so a failure here is no reason to lose the result.
    await client.delete(_id).catch(() => undefined);
  }
}
