/// <reference types="@cloudflare/workers-types" />
/**
 * Lists the photos in one folder of the R2 bucket with their camera data, so
 * the Studio can add a whole folder to an album at once.
 *
 *   GET /import?prefix=tottori/
 *
 * A browser cannot list a bucket, and reading camera data there would mean
 * downloading every original. This Worker reads only the start of each file.
 */
import { readExif, type ExifFields } from '../../src/lib/exif.ts';

export interface Env {
  BUCKET: R2Bucket;
  /** Comma-separated origins that may call this Worker from a browser. Any, if not set. */
  ALLOWED_ORIGINS?: string;
}

interface PhotoResult extends ExifFields {
  filename: string;
}

/** Camera data sits at the start of a JPEG. */
const HEADER_BYTES = 128 * 1024;
const JPEG = /\.jpe?g$/i;

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  return {
    'Access-Control-Allow-Origin': !allowed.length
      ? '*'
      : allowed.includes(origin)
        ? origin
        : allowed[0],
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const headers = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { headers });

    const url = new URL(request.url);
    if (url.pathname !== '/import') {
      return Response.json({ error: 'Not found' }, { status: 404, headers });
    }
    const prefix = url.searchParams.get('prefix');
    if (!prefix) {
      return Response.json(
        { error: 'Add ?prefix=folder/ to the address' },
        { status: 400, headers },
      );
    }
    try {
      return Response.json({ photos: await listPhotos(env.BUCKET, prefix) }, { headers });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not list the bucket';
      return Response.json({ error: message }, { status: 500, headers });
    }
  },
};
