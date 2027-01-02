/**
 * Hangs an album's photos in rows that fill the wall. The photos in a row share one height,
 * nothing is cropped, and the order never changes.
 *
 * Rows that are all alike look like a contact sheet, so they follow a rhythm: on a wide screen,
 * two large photos take turns with three smaller ones. The rows that come closest to it are
 * found for the album as a whole, so that the last photos fit in as well as the first.
 */

export interface WallItem {
  /** Width divided by height. */
  ratio: number;
  /** Gives the photo a row of its own. */
  featured?: boolean;
}

/** How photos hang on one kind of screen. */
export interface Hanging {
  /** What the ratios in a row should add up to. Two photos of 3:2 make 3. The rows take turns. */
  rhythm: number[];
  /** The most photos in a row. */
  most: number;
  /** The lowest a row may be, on a wall of this width with this gutter. All in pixels. */
  low: number;
  width: number;
  gutter: number;
}

/** Below 760px, from 760px, and from 1200px. The walls are those of 390, 768 and 1440px screens. */
export const NARROW: Hanging = { rhythm: [1.5], most: 2, low: 190, width: 350, gutter: 8 };
export const MEDIUM: Hanging = { rhythm: [3], most: 3, low: 200, width: 688, gutter: 12 };
export const WIDE: Hanging = { rhythm: [3, 4.5], most: 4, low: 240, width: 1312, gutter: 16 };

/** A photo's place in its row. */
export interface Place {
  /** What part of the row it takes, without the gutters. */
  share: number;
  /** How many photos hang in the row. */
  count: number;
}

/** Places every photo, staying as close to the rhythm as the photos allow. */
export function composeWall(items: WallItem[], hanging: Hanging): Place[] {
  const { rhythm, most, low, width, gutter } = hanging;
  // best[i][k]: the cheapest way to hang the photos from i on, starting at beat k.
  const best = Array.from({ length: items.length + 1 }, () =>
    rhythm.map(() => ({ cost: 0, count: 0 })),
  );

  for (let i = items.length - 1; i >= 0; i--) {
    rhythm.forEach((target, k) => {
      let choice = { cost: Infinity, count: 1 };
      let sum = 0;
      for (let count = 1; count <= most && i + count <= items.length; count++) {
        const { ratio, featured } = items[i + count - 1];
        if (featured && count > 1) break;
        sum += ratio;
        if (count > 1 && (width - (count - 1) * gutter) / sum < low) break;
        const miss = featured ? 0 : (sum - target) / target;
        const cost = miss * miss + best[i + count][(k + 1) % rhythm.length].cost;
        // Of two ways that are equally good, the one that starts with the fuller row.
        if (cost <= choice.cost + 1e-9) choice = { cost, count };
        if (featured) break;
      }
      best[i][k] = choice;
    });
  }

  const places: Place[] = [];
  for (let i = 0, k = 0; i < items.length; k = (k + 1) % rhythm.length) {
    const { count } = best[i][k];
    const row = items.slice(i, i + count);
    const sum = row.reduce((total, { ratio }) => total + ratio, 0);
    places.push(...row.map(({ ratio }) => ({ share: ratio / sum, count })));
    i += count;
  }
  return places;
}
