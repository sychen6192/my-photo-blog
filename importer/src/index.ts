/// <reference types="@cloudflare/workers-types" />
/**
 * Lists the photos in one folder of the R2 bucket with their camera data, so
 * the Studio can add a whole folder to an album at once.
 *
 *   POST /import?prefix=tottori/    the body is the secret of a ticket
 *
 * A browser cannot list a bucket, and reading camera data there would mean
 * downloading every original. This Worker reads only the start of each file.
 *
 * Folders can hold photos that are not published yet, so only editors of the
 * gallery get an answer. See src/lib/ticket.ts.
 */
import gallery from '#gallery';
import { readExif, type ExifFields } from '../../src/lib/exif.ts';
import { TICKET_LIFETIME, ticketId } from '../../src/lib/ticket.ts';

export interface Env {
  BUCKET: R2Bucket;
}

interface PhotoResult extends ExifFields {
  filename: string;
}

/** Camera data sits at the start of a JPEG. */
const HEADER_BYTES = 128 * 1024;
const JPEG = /\.jpe?g$/i;

async function isEditor(secret: string): Promise<boolean> {
  const { source } = gallery;
  if (!secret || source.type !== 'sanity') return false;
  const id = await ticketId(secret);
  const response = await fetch(
    `https://${source.projectId}.api.sanity.io/v2026-06-01/data/doc/${source.dataset}/${id}`,
  );
  if (!response.ok) throw new Error(`Sanity answered with ${response.status}`);
  const { documents } = (await response.json()) as { documents: { _createdAt: string }[] };
  return documents.some(({ _createdAt }) => Date.now() - Date.parse(_createdAt) < TICKET_LIFETIME);
}

async function listPhotos(bucket: R2Bucket, prefix: string): Promise<PhotoResult[]> {
  const photos: PhotoResult[] = [];
  let cursor: string | undefined;
  do {
    const listing = await bucket.list({ prefix, cursor, limit: 1000 });
    for (const { key } of listing.objects) {
      if (!JPEG.test(key)) continue;
      let fields: ExifFields = {};
      try {
        const file = await bucket.get(key, { range: { offset: 0, length: HEADER_BYTES } });
        if (file) fields = await readExif(await file.arrayBuffer());
      } catch {
        // A file without readable camera data still belongs in the album.
      }
      photos.push({ filename: key, ...fields });
    }
    cursor = listing.truncated ? listing.cursor : undefined;
  } while (cursor);
  return photos.sort((a, b) => a.filename.localeCompare(b.filename, 'en', { numeric: true }));
}

/** Any page may read the answers: what protects them is the ticket, not the origin. */
const answer = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'Access-Control-Allow-Origin': '*' } });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/import') return answer({ error: 'Not found' }, 404);

    const prefix = url.searchParams.get('prefix');
    if (!prefix) return answer({ error: 'Add ?prefix=folder/ to the address' }, 400);

    try {
      if (!(await isEditor(await request.text()))) {
        return answer({ error: 'Only the Studio of this gallery can list photos' }, 403);
      }
      return answer({ photos: await listPhotos(env.BUCKET, prefix) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not list the bucket';
      return answer({ error: message }, 500);
    }
  },
};
