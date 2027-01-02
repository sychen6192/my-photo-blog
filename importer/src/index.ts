/// <reference types="@cloudflare/workers-types" />
/**
 * Reads and writes the R2 bucket for the Studio, because a browser can do neither.
 *
 *   GET /photos?folder=tottori/            names and sizes of the photos in a folder
 *   GET /photo?key=tottori/DSCF4717.JPG    camera data of one photo
 *   PUT /photo?key=tottori/DSCF4717.JPG    stores a photo and answers with its camera data
 *
 * One photo per request keeps each request within the 10 ms of computing time that
 * Cloudflare's free plan allows, however large an album gets.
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

async function list(
  bucket: R2Bucket,
  prefix: string,
): Promise<{ filename: string; size: number }[]> {
  const photos: { filename: string; size: number }[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, cursor });
    for (const { key, size } of page.objects) {
      if (JPEG.test(key)) photos.push({ filename: key, size });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return photos;
}

async function read(bucket: R2Bucket, filename: string): Promise<Response> {
  const file = await bucket.get(filename, { range: { offset: 0, length: HEADER_BYTES } });
  if (!file) return answer({ error: 'There is no such photo' }, 404);
  // A file without readable camera data still belongs in the album.
  const fields = await readExif(await file.arrayBuffer()).catch(() => ({}));
  return answer({ filename, ...fields } satisfies PhotoResult);
}

/** Never replaces a file: it may be on the site already, or belong to another album. */
async function store(bucket: R2Bucket, filename: string, request: Request): Promise<Response> {
  const stored = await bucket.put(filename, request.body, {
    onlyIf: new Headers({ 'If-None-Match': '*' }),
    httpMetadata: { contentType: 'image/jpeg' },
  });
  if (!stored) return answer({ error: 'There is a file of this name already' }, 409);
  return read(bucket, filename);
}

/** Any page may read the answers: what protects them is the ticket, not the origin. */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '7200',
};
const answer = (body: object, status = 200) => Response.json(body, { status, headers: CORS });

export default {
  async fetch(request: Request, { BUCKET }: Env): Promise<Response> {
    const { method } = request;
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    const { pathname, searchParams } = new URL(request.url);
    const folder = searchParams.get('folder');
    const key = searchParams.get('key');
    try {
      if (!(await isEditor(request))) {
        return answer({ error: 'Only the Studio of this gallery gets an answer' }, 403);
      }
      if (method === 'GET' && pathname === '/photos' && folder) {
        return answer({ photos: await list(BUCKET, folder) });
      }
      if (pathname === '/photo' && key && PHOTO.test(key)) {
        if (method === 'GET') return await read(BUCKET, key);
        if (method === 'PUT') return await store(BUCKET, key, request);
      }
      return answer({ error: 'Not found' }, 404);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The bucket did not answer';
      return answer({ error: message }, 500);
    }
  },
};
