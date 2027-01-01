/**
 * Arranges photos in rows, like the pages of a photo book.
 *
 * Photos in a row share one height, so a row's height depends on the sum of
 * their aspect ratios: a single 3:2 photo (1.5) is tall, three side by side
 * (4.5) are low. A rhythm is the sum to aim for in each row in turn. Photos
 * are never cropped and never leave the order the photographer gave them.
 */

/** Wide screens: pairs, threes and single photos take turns. */
export const WIDE = [3, 4.5, 1.5, 3, 4.5, 3, 1.5, 4.5];
/** Phones: one photo across the screen, now and then a pair. */
export const NARROW = [1.5, 1.5, 1.5, 3];

const MAX_PER_ROW = 6;

export interface RowItem {
  ratio: number;
  /** Gives the photo a row of its own. */
  featured?: boolean;
}

export interface RowPlace {
  /** How many photos share the row. */
  count: number;
  /** Sum of the aspect ratios in the row. */
  sum: number;
  /** Whether this photo ends the row. */
  last: boolean;
}

/** Finds the row breaks that stay closest to the rhythm over the whole album. */
export function composeRows(items: RowItem[], rhythm: number[]): RowPlace[] {
  const total = items.length;
  // best[i][k]: lowest cost for the photos from i on, when the next row is beat k of the rhythm.
  const best = Array.from({ length: total + 1 }, () => rhythm.map(() => ({ cost: 0, count: 0 })));

  for (let i = total - 1; i >= 0; i--) {
    for (let beat = 0; beat < rhythm.length; beat++) {
      let choice = { cost: Infinity, count: 1 };
      let sum = 0;
      for (let count = 1; count <= MAX_PER_ROW && i + count <= total; count++) {
        const item = items[i + count - 1];
        sum += item.ratio;
        if (item.featured && count > 1) break;
        const miss = item.featured ? 0 : (sum - rhythm[beat]) / rhythm[beat];
        const cost = miss * miss + best[i + count][(beat + 1) % rhythm.length].cost;
        if (cost < choice.cost) choice = { cost, count };
        if (item.featured) break;
      }
      best[i][beat] = choice;
    }
  }

  const places: RowPlace[] = [];
  for (let i = 0, beat = 0; i < total; beat = (beat + 1) % rhythm.length) {
    const { count } = best[i][beat];
    const sum = items.slice(i, i + count).reduce((s, item) => s + item.ratio, 0);
    for (let n = 0; n < count; n++) places.push({ count, sum, last: n === count - 1 });
    i += count;
  }
  return places;
}
