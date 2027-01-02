/// <reference types="@cloudflare/workers-types" />
/**
 * The only code that runs on the server. Pages are plain files that Cloudflare sends
 * without coming here; this is how the Studio reaches the R2 bucket.
 *
 *   GET /api/photos?folder=tottori/            what is in a folder
 *   GET /api/photo?key=tottori/DSCF4717.JPG    camera data of one photo
 *   PUT /api/photo?key=tottori/DSCF4717.JPG    stores a photo
 *
 * One photo per request keeps each request within the 10 ms of computing time that
 * Cloudflare's free plan allows, however large an album gets.
 *
 * Folders can hold photos that are not published yet, so only editors of the
 * gallery get an answer. See src/lib/ticket.ts.
 */
import gallery from '#gallery';
import { readExif } from '../src/lib/exif.ts';
import { TICKET_LIFETIME, ticketId } from '../src/lib/ticket.ts';

export interface Env {
  BUCKET: R2Bucket;
}

/** Camera data sits at the start of a JPEG. */
const HEADER_BYTES = 128 * 1024;
const JPEG = /\.jpe?g$/i;
/** Photos live in folders. What lies beside the folders belongs to something else. */
const PHOTO = /^[^/]+\/.+\.jpe?g$/i;

async function isEditor(request: Request): Promise<boolean> {
  const { source } = gallery;
  const secret = request.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!secret || source.type !== 'sanity') return false;
  const id = await ticketId(secret);
  const response = await fetch(
    `https://${source.projectId}.api.sanity.io/v2026-06-01/data/doc/${source.dataset}/${id}`,
  );
  if (!response.ok) throw new Error(`Sanity answered with ${response.status}`);
  const { documents } = (await response.json()) as { documents: { _createdAt: string }[] };
  return documents.some(({ _createdAt }) => Date.now() - Date.parse(_createdAt) < TICKET_LIFETIME);
}

const answer = (body: object, status = 200) => Response.json(body, { status });

/** Names of the photos in a folder, with the size of the file each was made from. */
async function list(bucket: R2Bucket, prefix: string): Promise<Response> {
  const photos: { filename: string; size: number }[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, cursor, include: ['customMetadata'] });
    for (const { key, size, customMetadata } of page.objects) {
      if (!JPEG.test(key)) continue;
      photos.push({ filename: key, size: Number(customMetadata?.original) || size });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return answer({ photos });
}

async function read(bucket: R2Bucket, filename: string): Promise<Response> {
  const file = await bucket.get(filename, { range: { offset: 0, length: HEADER_BYTES } });
  if (!file) return answer({ error: 'There is no such photo' }, 404);
  // A file without readable camera data still belongs in the album.
  const details = await readExif(await file.arrayBuffer()).catch(() => ({}));
  return answer({ filename, ...details });
}

/** Never replaces a file: it may be on the site already, or belong to another album. */
async function store(
  bucket: R2Bucket,
  filename: string,
  original: string,
  request: Request,
): Promise<Response> {
  const stored = await bucket.put(filename, request.body, {
    onlyIf: new Headers({ 'If-None-Match': '*' }),
    httpMetadata: { contentType: 'image/jpeg' },
    customMetadata: { original },
  });
  return stored
    ? answer({ filename }, 201)
    : answer({ error: 'There is a file of this name already' }, 409);
}

export default {
  async fetch(request: Request, { BUCKET }: Env): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url);
    const folder = searchParams.get('folder');
    const key = searchParams.get('key');
    try {
      if (!(await isEditor(request))) {
        return answer({ error: 'Only the Studio of this gallery gets an answer' }, 403);
      }
      if (request.method === 'GET' && pathname === '/api/photos' && folder) {
        return await list(BUCKET, folder);
      }
      if (pathname === '/api/photo' && key && PHOTO.test(key)) {
        if (request.method === 'GET') return await read(BUCKET, key);
        if (request.method === 'PUT') {
          return await store(BUCKET, key, searchParams.get('original') ?? '', request);
        }
      }
      return answer({ error: 'Not found' }, 404);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The bucket did not answer';
      console.error(JSON.stringify({ message, method: request.method, pathname, key }));
      return answer({ error: message }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
