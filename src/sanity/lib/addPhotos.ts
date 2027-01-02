/**
 * Works out how files get into an album. It knows nothing about Sanity or the
 * network, so it can be tested without them.
 */
import type { StoredFile } from './bucket';
import { MEASURED, type PhotoLike } from './photoPatches';

/** One photo to add to the album. */
export interface Job {
  filename: string;
  /** The file it comes from. Without one, the bucket has to say what is known about it. */
  file?: File;
  /** Whether the bucket lacks it. */
  upload?: boolean;
}

/** A file that did not make it: one of these reasons, or the message of an error. */
export interface Problem {
  name: string;
  reason: 'notJpeg' | 'unreadable' | 'nameTaken' | (string & {});
}

const JPEG = /\.jpe?g$/i;

/** Cameras count their files, so the order of the names is the order of the shots. */
const byName = (a: Job, b: Job) => a.filename.localeCompare(b.filename, 'en', { numeric: true });

/** Whether the album lacks a photo, or something that its file can tell. */
const isIncomplete = (photo: PhotoLike | undefined) =>
  !photo || MEASURED.some((name) => photo[name] == null);

/** Where new photos go: next to those the album has, or else into a folder named after its address. */
export function uploadFolder(photos: PhotoLike[], slug?: string): string | undefined {
  const neighbour = photos.findLast(({ filename }) => filename?.includes('/'))?.filename;
  if (neighbour) return neighbour.slice(0, neighbour.lastIndexOf('/') + 1);
  return slug ? `${slug}/` : undefined;
}

/**
 * Compares chosen files with the album and with what the bucket has. Choosing the same
 * files again only uploads the ones that are missing, and completes what is known about
 * the others.
 */
export function planUpload(
  photos: PhotoLike[],
  stored: StoredFile[],
  folder: string,
  files: File[],
): { jobs: Job[]; problems: Problem[] } {
  const album = new Map(photos.map((photo) => [photo.filename, photo]));
  const sizes = new Map(stored.map(({ filename, size }) => [filename, size]));
  const jobs: Job[] = [];
  const problems: Problem[] = [];
  for (const file of files) {
    const { name } = file;
    const filename = folder + name;
    const size = sizes.get(filename);
    if (!JPEG.test(name) || !file.size) problems.push({ name, reason: 'notJpeg' });
    else if (size !== undefined && size !== file.size) problems.push({ name, reason: 'nameTaken' });
    else if (size === undefined || isIncomplete(album.get(filename))) {
      jobs.push({ filename, file, upload: size === undefined });
    }
  }
  return { jobs: jobs.sort(byName), problems };
}

/** The photos of a folder that the album lacks, or of which it lacks camera data. */
export function planImport(photos: PhotoLike[], stored: StoredFile[]): Job[] {
  const album = new Map(photos.map((photo) => [photo.filename, photo]));
  return stored
    .filter(({ filename }) => isIncomplete(album.get(filename)))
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
