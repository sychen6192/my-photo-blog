/**
 * The logic behind the photo list in the Studio. It knows nothing about Sanity,
 * so it can be tested without one; the component turns the results into patches.
 */
import type { ExifFields } from '../../lib/exif';

/** A member of `photos[]`. Only these fields matter here. */
export interface PhotoLike {
  _key?: string;
  filename?: string;
  [field: string]: unknown;
}

/** What is known about a photo before anyone has edited it. */
export interface ImportedPhoto extends ExifFields {
  filename: string;
}

/** Fields that come from the file and nobody types by hand. */
export const MEASURED = ['camera', 'lens', 'exif', 'takenAt', 'width', 'height'] as const;
type Measured = Partial<Pick<ImportedPhoto, (typeof MEASURED)[number]>>;

/**
 * Compares a folder with the album. New files are added, so importing the same
 * folder twice creates no duplicates. Photos that are already there only gain
 * details they lack; nothing an editor changed is overwritten.
 */
export function mergeImport(
  photos: PhotoLike[],
  imported: ImportedPhoto[],
): { added: ImportedPhoto[]; filled: { key: string; fields: Measured }[] } {
  const known = new Map(photos.map((photo) => [photo.filename, photo]));
  const added = imported.filter((file) => !known.has(file.filename));
  const filled = imported.flatMap((file) => {
    const photo = known.get(file.filename);
    if (!photo?._key) return [];
    const missing = MEASURED.filter((name) => photo[name] == null && file[name] != null);
    if (!missing.length) return [];
    const fields = Object.fromEntries(missing.map((name) => [name, file[name]])) as Measured;
    return [{ key: photo._key, fields }];
  });
  return { added, filled };
}

/** Which neighbour to insert next to when moving a photo. */
export interface MoveTarget {
  anchorKey: string;
  position: 'before' | 'after';
}

/**
 * Finds the neighbour for moving a photo one place up (-1) or down (+1).
 * Returns null when there is nowhere to go or nothing to anchor to.
 */
export function moveTarget(photos: PhotoLike[], key: string, direction: -1 | 1): MoveTarget | null {
  const index = photos.findIndex((photo) => photo._key === key);
  if (index === -1) return null;
  const anchorKey = photos[index + direction]?._key;
  if (!anchorKey) return null;
  return { anchorKey, position: direction === -1 ? 'before' : 'after' };
}

/**
 * Titles in pasted text, one per line. A list copied from elsewhere often comes with
 * numbers or bullets, which go when every line has one.
 */
export function pastedTitles(text: string): string[] {
  const lines = text.split(/[\r\n]+/).map((line) => line.trim());
  const titles = lines.filter(Boolean);
  const marker = /^(\d+[.)、]|[-*•])\s*/;
  return titles.every((title) => marker.test(title))
    ? titles.map((title) => title.replace(marker, ''))
    : titles;
}

/** What to store for typed text. Undefined clears the field instead of saving an empty string. */
export function captionValue(raw: string): string | undefined {
  return raw.trim() || undefined;
}
