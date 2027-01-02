import type { Photo } from './albums.ts';

/** What the viewer needs to know about a photo, as attributes of its link. */
export function slide({ large, camera, lens, exposure, day }: Photo) {
  // For the label below the photo: what it was taken with, then how and when.
  const lines = [
    [camera, lens],
    [...exposure, day],
  ]
    .map((line) => line.filter(Boolean))
    .filter((line) => line.length);
  return {
    'data-slide': '',
    'data-pswp-src': large.src,
    'data-pswp-width': large.width,
    'data-pswp-height': large.height,
    'data-camera': lines.length ? JSON.stringify(lines) : undefined,
  };
}
