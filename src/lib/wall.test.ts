import { describe, expect, it } from 'vitest';
import { composeWall, hang, WALL, type Hanging, type Place, type WallItem } from './wall.ts';

const { narrow: NARROW, wide: WIDE } = WALL;
const LANDSCAPE: WallItem = { ratio: 1.5 };
const PORTRAIT: WallItem = { ratio: 2 / 3 };
const album = (count: number, item = LANDSCAPE) => Array.from({ length: count }, () => item);

/** Splits the photos into the rows they hang in. */
function rows(places: Place[]): Place[][] {
  const result: Place[][] = [];
  for (let i = 0; i < places.length; i += places[i].count) {
    result.push(places.slice(i, i + places[i].count));
  }
  return result;
}
const counts = (items: WallItem[], hanging: Hanging) =>
  rows(composeWall(items, hanging)).map((row) => row.length);

describe('composeWall', () => {
  it('hangs four photos in a row, and two on a phone', () => {
    expect(counts(album(8), WIDE)).toEqual([4, 4]);
    expect(counts(album(4), NARROW)).toEqual([2, 2]);
  });

  it('leaves the end of a short last row empty, and its photos as large as the others', () => {
    const places = composeWall(album(9), WIDE);
    expect(rows(places).map((row) => row.length)).toEqual([4, 4, 1]);
    for (const { share } of places) expect(share).toBeCloseTo(1 / 4);
  });

  it('hangs more portraits in a row, so that they are no larger than the others', () => {
    expect(counts([...album(4), ...album(8, PORTRAIT), ...album(4)], WIDE)).toEqual([4, 8, 4]);
    expect(counts([PORTRAIT, ...album(3), ...album(4)], WIDE)).toEqual([4, 4]);
  });

  it('gives a featured photo a row of its own', () => {
    const items = album(9).map((item, i) => ({ ...item, featured: i === 4 }));
    for (const hanging of [NARROW, WIDE]) {
      expect(composeWall(items, hanging)[4]).toEqual({ share: 1, count: 1 });
    }
    expect(counts(items, WIDE)).toEqual([4, 1, 4]);
  });

  it('fills every row but a short last one, whatever the album', () => {
    const shapes = [1.5, 2 / 3, 1, 1.78, 0.8, 1.5, 1.5, 3];
    for (let count = 0; count <= 50; count++) {
      const mixed = album(count).map((_, i) => ({ ratio: shapes[(i * 7) % shapes.length] }));
      for (const items of [album(count), album(count, PORTRAIT), mixed]) {
        for (const hanging of [NARROW, WIDE]) {
          const places = composeWall(items, hanging);
          expect(places).toHaveLength(count);

          let i = 0;
          const hung = rows(places);
          for (const row of hung) {
            const ratios = items.slice(i, (i += row.length)).map(({ ratio }) => ratio);
            const sum = ratios.reduce((total, ratio) => total + ratio, 0);
            const short = row === hung[hung.length - 1] && sum < hanging.least;
            row.forEach(({ share }, k) => {
              expect(share).toBeCloseTo(ratios[k] / (short ? hanging.target : sum));
            });
            expect(row.length).toBeLessThanOrEqual(hanging.most);
          }
        }
      }
    }
  });
});

describe('hang', () => {
  it('places a photo on both kinds of screen', () => {
    expect(hang(album(5))[0]).toEqual({
      narrow: { share: 0.5, count: 2 },
      wide: { share: 0.25, count: 4 },
    });
  });
});
