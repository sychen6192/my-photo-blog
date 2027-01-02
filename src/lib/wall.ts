/**
 * Hangs an album's photos on a wall without cropping them or changing their order.
 *
 * There are two ways to hang a group. In a row, photos share one height. In a
 * cluster, one large photo stands beside two smaller ones stacked to the same
 * height. A rhythm names the group to aim for in each turn, so large and small
 * photos alternate, and the groups that fit an album best are found for the
 * album as a whole. That way no photo is left alone at the end.
 */

/** Width of the grid. Fine enough that rounding stays under a pixel or two. */
export const COLUMNS = 120;

/** `left` and `right`: a cluster with its large photo on that side. A number: a row whose aspect ratios add up to it. */
export type Beat = 'left' | 'right' | number;

/** Wide screens: a cluster, a pair, a mirrored cluster, three in a row. */
export const WIDE: Beat[] = ['left', 3, 'right', 4.5];
/** Phones: one photo across the screen, then a pair. */
export const NARROW: Beat[] = [1.5, 3, 1.5];

/** What a row costs where the rhythm asks for a cluster. */
const NO_CLUSTER = 0.15;
const MAX_PER_ROW = 6;

export interface WallItem {
  /** Width divided by height. */
  ratio: number;
  /** Gives the photo the full width. */
  featured?: boolean;
}

/** Position in the grid, in CSS terms: lines count from 1. */
export interface Place {
  column: number;
  columns: number;
  row: number;
  rows: number;
}

const isWide = ({ ratio, featured }: WallItem) => ratio >= 1.2 && ratio <= 2.2 && !featured;

/** Shares out the columns in proportion, without losing one to rounding. */
function share(parts: number[]): { start: number; span: number }[] {
  const total = parts.reduce((sum, part) => sum + part, 0);
  let sum = 0;
  return parts.map((part) => {
    const start = Math.round((sum / total) * COLUMNS);
    sum += part;
    return { start: start + 1, span: Math.round((sum / total) * COLUMNS) - start };
  });
}

function hangRow(items: WallItem[], row: number): Place[] {
  return share(items.map((item) => item.ratio)).map(({ start, span }) => ({
    column: start,
    columns: span,
    row,
    rows: 1,
  }));
}

function hangCluster(items: WallItem[], side: 'left' | 'right', row: number): Place[] {
  const [large, upper, lower] = side === 'left' ? items : [items[2], items[0], items[1]];
  // Both columns end at the same height when their widths have this proportion.
  const width = large.ratio * (1 / upper.ratio + 1 / lower.ratio);
  const [first, second] = share(side === 'left' ? [width, 1] : [1, width]);
  const [big, small] = side === 'left' ? [first, second] : [second, first];
  const places = [
    { column: big.start, columns: big.span, row, rows: 2 },
    { column: small.start, columns: small.span, row, rows: 1 },
    { column: small.start, columns: small.span, row: row + 1, rows: 1 },
  ];
  return side === 'left' ? places : [places[1], places[2], places[0]];
}

/** Places every photo, staying as close to the rhythm as the photos allow. */
export function composeWall(items: WallItem[], rhythm: Beat[]): Place[] {
  const total = items.length;
  type Choice = { cost: number; count: number; cluster: boolean };
  // best[i][k]: the cheapest way to hang the photos from i on, starting at beat k.
  const best: Choice[][] = Array.from({ length: total + 1 }, () =>
    rhythm.map(() => ({ cost: 0, count: 0, cluster: false })),
  );

  for (let i = total - 1; i >= 0; i--) {
    rhythm.forEach((beat, k) => {
      const after = (count: number) => best[i + count][(k + 1) % rhythm.length].cost;
      const target = typeof beat === 'number' ? beat : 3;
      let choice: Choice = { cost: Infinity, count: 1, cluster: false };

      if (typeof beat !== 'number' && i + 3 <= total && items.slice(i, i + 3).every(isWide)) {
        choice = { cost: after(3), count: 3, cluster: true };
      }
      let sum = 0;
      for (let count = 1; count <= MAX_PER_ROW && i + count <= total; count++) {
        const item = items[i + count - 1];
        if (item.featured && count > 1) break;
        sum += item.ratio;
        const miss = item.featured ? 0 : (sum - target) / target;
        const extra = typeof beat === 'number' || item.featured ? 0 : NO_CLUSTER;
        const cost = miss * miss + extra + after(count);
        if (cost < choice.cost) choice = { cost, count, cluster: false };
        if (item.featured) break;
      }
      best[i][k] = choice;
    });
  }

  const places: Place[] = [];
  for (let i = 0, k = 0, row = 1; i < total; k = (k + 1) % rhythm.length) {
    const { count, cluster } = best[i][k];
    const group = items.slice(i, i + count);
    places.push(
      ...(cluster ? hangCluster(group, rhythm[k] as 'left' | 'right', row) : hangRow(group, row)),
    );
    row += cluster ? 2 : 1;
    i += count;
  }
  return places;
}
