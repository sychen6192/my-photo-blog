/**
 * Works out how files get into an album. It knows nothing about Sanity or the
 * network, so it can be tested without them.
 */
import type { StoredFile } from './bucket';
import { MEASURED, type PhotoLike } from './photoPatches';

/** One photo to add. Without a file it is in the bucket already and only has to be read. */
export interface Job {
  filename: string;
  file?: File;
}

/** A file that did not make it: one of these reasons, or the message of an error. */
export interface Problem {
  name: string;
  reason: 'notJpeg' | 'tooLarge' | 'nameTaken' | (string & {});
}

const JPEG = /\.jpe?g$/i;
/** Cloudflare turns away larger requests on the free plan. */
const MAX_BYTES = 100_000_000;

/** Cameras count their files, so the order of the names is the order of the shots. */
const byName = (a: Job, b: Job) => a.filename.localeCompare(b.filename, 'en', { numeric: true });

/** Where new photos go: next to those the album has, or else into a folder named after its address. */
export function uploadFolder(photos: PhotoLike[], slug?: string): string | undefined {
  const neighbour = photos.findLast(({ filename }) => filename?.includes('/'))?.filename;
  if (neighbour) return neighbour.slice(0, neighbour.lastIndexOf('/') + 1);
  return slug ? `${slug}/` : undefined;
}

/**
 * Compares chosen files with the album and with what the bucket has. Choosing the
 * same files again after an interruption only uploads the ones that are missing.
 */
export function planUpload(
  photos: PhotoLike[],
  stored: StoredFile[],
  folder: string,
  files: File[],
): { jobs: Job[]; problems: Problem[] } {
  const album = new Set(photos.map(({ filename }) => filename));
  const sizes = new Map(stored.map(({ filename, size }) => [filename, size]));
  const jobs: Job[] = [];
  const problems: Problem[] = [];
  for (const file of files) {
    const { name } = file;
    const filename = folder + name;
    const size = sizes.get(filename);
    if (!JPEG.test(name) || !file.size) problems.push({ name, reason: 'notJpeg' });
    else if (file.size > MAX_BYTES) problems.push({ name, reason: 'tooLarge' });
    else if (size !== undefined && size !== file.size) problems.push({ name, reason: 'nameTaken' });
    else if (!album.has(filename))
      jobs.push(size === undefined ? { filename, file } : { filename });
  }
  return { jobs: jobs.sort(byName), problems };
}

/** The photos of a folder that the album lacks, or of which it lacks camera data. */
export function planImport(photos: PhotoLike[], stored: StoredFile[]): Job[] {
  const album = new Map(photos.map((photo) => [photo.filename, photo]));
  return stored
    .filter(({ filename }) => {
      const photo = album.get(filename);
      return !photo || MEASURED.some((name) => photo[name] == null);
    })
    .map(({ filename }) => ({ filename }))
    .sort(byName);
}

/** Runs a few jobs at a time and hands over their results in the order of the list. */
export async function inOrder<T, R>(
  list: T[],
  atOnce: number,
  run: (item: T) => Promise<R>,
  done: (result: R) => void,
): Promise<void> {
  const running: Promise<R>[] = [];
  for (const item of list) {
    if (running.length === atOnce) done(await running.shift()!);
    running.push(run(item));
  }
  for (const result of running) done(await result);
}
