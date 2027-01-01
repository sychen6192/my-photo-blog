/** Asks the importer Worker for the photos in a folder. */
import { ticketId } from '../../lib/ticket';
import type { ImportedPhoto } from './photoPatches';

/** What the editor's own Sanity client has to do here. */
interface EditorClient {
  create(document: { _id: string; _type: string }): Promise<unknown>;
  delete(id: string): Promise<unknown>;
}

export async function importFolder(
  client: EditorClient,
  importer: string,
  folder: string,
): Promise<ImportedPhoto[]> {
  const secret = crypto.randomUUID();
  const _id = await ticketId(secret);
  await client.create({ _id, _type: 'importTicket' });
  try {
    const response = await fetch(
      `${importer.replace(/\/+$/, '')}/import?prefix=${encodeURIComponent(folder)}`,
      { method: 'POST', body: secret },
    );
    const body = (await response.json().catch(() => ({}))) as {
      photos?: ImportedPhoto[];
      error?: string;
    };
    if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
    return body.photos ?? [];
  } finally {
    // It expires anyway, so a failure here is no reason to lose the result.
    await client.delete(_id).catch(() => undefined);
  }
}
