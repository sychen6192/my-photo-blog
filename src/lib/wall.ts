/**
 * Hangs an album's photos in rows that fill the wall. The photos in a row share one height,
 * nothing is cropped, and the order never changes.
 *
 * Each row aims at a certain height, and on an album's own page two heights take turns. The rows
 * that come closest are found for the album as a whole, so that the last photos fit in as well
 * as the first.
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
  /**
   * What the ratios in the last row add up to at least, or else it stays as high as the others
   * and leaves some of the wall empty. Without this every row fills the wall.
   */
  least?: number;
  /** The width of the wall in CSS, for the browser's choice of a file. */
  room: string;
  /**
   * How much of that is enough for a phone with three pixels to a point, in windows up to this
   * many pixels wide. Nobody sees the third one in a small photo, and the next smaller file is a
   * third of the size.
   */
  phone?: { upTo: number; part: number };
}

/** Below 760px, from 760px, from 1200px and, where that helps, from 1680px. */
export interface Wall {
  narrow: Hanging;
  medium: Hanging;
  wide: Hanging;
  vast?: Hanging;
}

/** On an album's own page: large photos, with some air between them. Widths of 390, 768 and 1440px. */
export const ALBUM: Wall = {
  narrow: { rhythm: [1.5], most: 2, low: 190, width: 350, gutter: 8, room: '100vw - 2.5rem' },
  medium: { rhythm: [3], most: 3, low: 200, width: 688, gutter: 12, room: '100vw - 5rem' },
  wide: {
    rhythm: [3, 4.5],
    most: 4,
    low: 240,
    width: 1312,
    gutter: 16,
    room: 'min(100vw - 8rem, 105rem)',
  },
};

/** On the home page: many photos at once, close together. Widths of 390, 768, 1440 and 1920px. */
export const HOME: Wall = {
  narrow: {
    rhythm: [3],
    most: 5,
    low: 100,
    width: 382,
    gutter: 4,
    least: 1.5,
    room: '100vw - 0.5rem',
    phone: { upTo: 500, part: 0.55 },
  },
  medium: {
    rhythm: [6],
    most: 9,
    low: 95,
    width: 760,
    gutter: 4,
    least: 4,
    room: '100vw - 0.5rem',
    phone: { upTo: 1000, part: 0.55 },
  },
  wide: {
    rhythm: [6],
    most: 9,
    low: 180,
    width: 1408,
    gutter: 4,
    least: 4,
    room: '100vw - 2rem',
  },
  vast: {
    rhythm: [7.5],
    most: 12,
    low: 200,
    width: 1888,
    gutter: 4,
    least: 5,
    room: '100vw - 2rem',
  },
};

/** A photo's place in its row. */
export interface Place {
  /** What part of the row it takes, without the gutters. */
  share: number;
  /** How many photos hang in the row. */
  count: number;
}

/** Places every photo, staying as close to the rhythm as the photos allow. */
export function composeWall(items: WallItem[], hanging: Hanging): Place[] {
  const { rhythm, most, low, width, gutter, least = 0 } = hanging;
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
    i += count;
    const short = i === items.length && sum < least;
    places.push(...row.map(({ ratio }) => ({ share: ratio / (short ? rhythm[k] : sum), count })));
  }
  return places;
}

/** A photo's place on every kind of screen. */
export type Places = { [Screen in keyof Wall]: Place };

/** Places every photo on all of them. */
export function hang(items: WallItem[], { narrow, medium, wide, vast }: Wall): Places[] {
  const on = (hanging: Hanging) => composeWall(items, hanging);
  const [phone, tablet, desk, large] = [on(narrow), on(medium), on(wide), vast && on(vast)];
  return items.map((_, i) => ({
    narrow: phone[i],
    medium: tablet[i],
    wide: desk[i],
    vast: large?.[i],
  }));
}
