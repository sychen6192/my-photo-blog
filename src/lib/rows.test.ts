import { describe, expect, it } from 'vitest';
import { composeRows, NARROW, WIDE, type RowItem } from './rows.ts';

const landscape: RowItem = { ratio: 1.5 };
const portrait: RowItem = { ratio: 2 / 3 };

/** Row sizes, for example [2, 3, 1]. */
function sizes(items: RowItem[], rhythm: number[]): number[] {
  return composeRows(items, rhythm)
    .filter((place) => place.last)
    .map((place) => place.count);
}

describe('composeRows', () => {
  it('follows the rhythm when every photo is 3:2', () => {
    expect(sizes(Array(8).fill(landscape), WIDE)).toEqual([2, 3, 1, 2]);
    expect(sizes(Array(5).fill(landscape), NARROW)).toEqual([1, 1, 1, 2]);
  });

  it('places every photo once, whatever the count', () => {
    for (let n = 0; n <= 60; n++) {
      const places = composeRows(Array(n).fill(landscape), WIDE);
      expect(places).toHaveLength(n);
      expect(sizes(Array(n).fill(landscape), WIDE).reduce((a, b) => a + b, 0)).toBe(n);
    }
  });

  it('puts two upright photos where one wide photo would go', () => {
    expect(sizes([portrait, portrait, landscape], NARROW)).toEqual([2, 1]);
  });

  it('gives a featured photo its own row', () => {
    const items = [landscape, landscape, { ...landscape, featured: true }, landscape, landscape];
    const places = composeRows(items, WIDE);
    expect(places[2]).toEqual({ count: 1, sum: 1.5, last: true });
  });

  it('reports the sum of the ratios in a row', () => {
    const [first] = composeRows([landscape, portrait], [13 / 6]);
    expect(first.sum).toBeCloseTo(1.5 + 2 / 3);
  });
});
