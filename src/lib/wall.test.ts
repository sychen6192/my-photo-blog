import { describe, expect, it } from 'vitest';
import { ALBUM, composeWall, hang, HOME, type Hanging, type Place, type WallItem } from './wall.ts';

const { narrow: NARROW, medium: MEDIUM, wide: WIDE } = ALBUM;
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
  it('lets two large photos take turns with three smaller ones on a wide screen', () => {
    expect(counts(album(10), WIDE)).toEqual([2, 3, 2, 3]);
    expect(counts(album(14), WIDE)).toEqual([2, 3, 2, 3, 2, 2]);
  });

  it('hangs two in a row on a tablet, and an odd one last', () => {
    expect(counts(album(5), MEDIUM)).toEqual([2, 2, 1]);
  });

  it('hangs one in a row on a phone, and portraits side by side', () => {
    expect(counts(album(3), NARROW)).toEqual([1, 1, 1]);
    expect(counts([LANDSCAPE, PORTRAIT, PORTRAIT, LANDSCAPE], NARROW)).toEqual([1, 2, 1]);
  });

  it('leaves no photo alone on a wide screen', () => {
    for (let count = 2; count <= 60; count++) {
      expect(Math.min(...counts(album(count), WIDE))).toBeGreaterThan(1);
    }
  });

  it('gives a featured photo a row of its own', () => {
    const items = album(7).map((item, i) => ({ ...item, featured: i === 3 }));
    for (const hanging of [NARROW, MEDIUM, WIDE]) {
      expect(composeWall(items, hanging)[3]).toEqual({ share: 1, count: 1 });
    }
  });

  it('fills every row with photos of one height, whatever the album', () => {
    const shapes = [1.5, 2 / 3, 1, 1.78, 0.8, 1.5, 1.5, 3];
    for (let count = 0; count <= 50; count++) {
      const mixed = album(count).map((_, i) => ({ ratio: shapes[(i * 7) % shapes.length] }));
      for (const items of [album(count), album(count, PORTRAIT), mixed]) {
        for (const hanging of [NARROW, MEDIUM, WIDE]) {
          const places = composeWall(items, hanging);
          expect(places).toHaveLength(count);

          let i = 0;
          for (const row of rows(places)) {
            const room = hanging.width - (row.length - 1) * hanging.gutter;
            const heights = row.map(({ share }) => (share * room) / items[i++].ratio);
            expect(row.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1);
            expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.01);
            expect(row.length).toBeLessThanOrEqual(hanging.most);
            if (row.length > 1) expect(heights[0]).toBeGreaterThanOrEqual(hanging.low);
          }
        }
      }
    }
  });
});

describe('the home page', () => {
  it('hangs two in a row on a phone, four on larger screens and five on the largest', () => {
    expect(counts(album(8), HOME.narrow)).toEqual([2, 2, 2, 2]);
    expect(counts(album(12), HOME.medium)).toEqual([4, 4, 4]);
    expect(counts(album(12), HOME.wide)).toEqual([4, 4, 4]);
    expect(counts(album(15), HOME.vast!)).toEqual([5, 5, 5]);
  });

  it('fills every row, but keeps a short last one as high as the others', () => {
    for (const hanging of Object.values(HOME)) {
      for (let count = 1; count <= 60; count++) {
        const hung = rows(composeWall(album(count), hanging));
        const sums = hung.map((row) => row.reduce((sum, { share }) => sum + share, 0));
        const last = hung[hung.length - 1];
        const short = last.length * LANDSCAPE.ratio < hanging.least!;
        for (const sum of short ? sums.slice(0, -1) : sums) expect(sum).toBeCloseTo(1);
        if (short) expect(last[0].share).toBeCloseTo(LANDSCAPE.ratio / hanging.rhythm[0]);
      }
    }
  });

  it('leaves no row short that more photos could have filled', () => {
    for (const hanging of [HOME.narrow, HOME.medium, HOME.wide]) {
      for (let count = 3; count <= 60; count++) {
        const hung = rows(composeWall(album(count), hanging));
        for (const row of hung) {
          expect(row.length * LANDSCAPE.ratio).toBeGreaterThanOrEqual(hanging.least!);
        }
      }
    }
  });
});

describe('hang', () => {
  it('places a photo on every kind of screen that the wall knows', () => {
    const [home] = hang(album(5), HOME);
    expect(Object.values(home).map((place) => place?.count)).toEqual([2, 5, 5, 5]);
    const [own] = hang(album(5), ALBUM);
    expect(own).toMatchObject({ narrow: { count: 1 }, wide: { count: 2 }, vast: undefined });
  });
});
