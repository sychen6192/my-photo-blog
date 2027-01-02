/**
 * Hangs photos in rows of about the same height that fill the wall. Nothing is cropped, and the
 * order never changes. Photos of 3:2 hang four in a row, and two on a phone. Where others are
 * among them, the rows that come closest to that are found for the album as a whole.
 */

export interface WallItem {
  /** Width divided by height. */
  ratio: number;
  /** Gives the photo a row of its own. */
  featured?: boolean;
}

/** How photos hang on one kind of screen. */
export interface Hanging {
  /** What the ratios in a row should add up to. Four photos of 3:2 make 6. */
  target: number;
  /**
   * What they add up to at least in the last row, or else that stays as high as the others and
   * leaves some of the wall empty.
   */
  least: number;
  /** The most photos in a row. */
  most: number;
}

/** Below 760px, and from there on. */
export interface Wall<T = Hanging> {
  narrow: T;
  wide: T;
}

export const WALL: Wall = {
  narrow: { target: 3, least: 2, most: 4 },
  wide: { target: 6, least: 5, most: 8 },
};

/** A photo's place in its row. */
export interface Place {
  /** What part of the row it takes, without the gutters. */
  share: number;
  /** How many photos hang in the row. */
  count: number;
}

/** What a short last row costs: less than a row of another height, but not nothing. */
const HOLE = 0.01;

/** Places every photo, in rows as close to the target as the photos allow. */
export function composeWall(items: WallItem[], { target, least, most }: Hanging): Place[] {
  const last = items.length;
  /** The ratios of the photos from `start` to `end`, when they make a row. */
  const row = (start: number, end: number) => {
    const photos = items.slice(start, end);
    const sum = photos.reduce((total, { ratio }) => total + ratio, 0);
    const alone = photos.length === 1 && Boolean(photos[0].featured);
    return { photos, sum, alone, short: !alone && end === last && sum < least };
  };

  // best[i]: the cheapest way to hang the photos from i on, and how many of them come first.
  const best = Array.from({ length: last + 1 }, () => ({ cost: 0, count: 0 }));
  for (let i = last - 1; i >= 0; i--) {
    best[i] = { cost: Infinity, count: 1 };
    for (let count = 1; count <= most && i + count <= last; count++) {
      const { photos, sum, alone, short } = row(i, i + count);
      if (count > 1 && photos.some((photo) => photo.featured)) break;
      const miss = alone ? 0 : (sum - target) / target;
      const cost = (short ? HOLE : miss * miss) + best[i + count].cost;
      // Of two ways that are equally good, the one that starts with the fuller row.
      if (cost <= best[i].cost + 1e-9) best[i] = { cost, count };
    }
  }

  const places: Place[] = [];
  while (places.length < last) {
    const { count } = best[places.length];
    const { photos, sum, short } = row(places.length, places.length + count);
    places.push(...photos.map(({ ratio }) => ({ share: ratio / (short ? target : sum), count })));
  }
  return places;
}

/** Places every photo on both kinds of screen. */
export function hang(items: WallItem[]): Wall<Place>[] {
  const narrow = composeWall(items, WALL.narrow);
  const wide = composeWall(items, WALL.wide);
  return items.map((_, i) => ({ narrow: narrow[i], wide: wide[i] }));
}
