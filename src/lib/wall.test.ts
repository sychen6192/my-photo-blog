import { describe, expect, it } from 'vitest';
import { COLUMNS, composeWall, NARROW, WIDE, type Place, type WallItem } from './wall.ts';

const wide: WallItem = { ratio: 1.5 };
const tall: WallItem = { ratio: 2 / 3 };
const album = (count: number, item = wide) => Array.from({ length: count }, () => item);

/** Widths as percentages, one array per photo in order: [width, rows]. */
const shape = (places: Place[]) =>
  places.map(({ columns, rows }) => [Math.round((100 * columns) / COLUMNS), rows]);

/** Counts how often each cell of the grid is covered. */
function coverage(places: Place[]): number[] {
  const height = Math.max(0, ...places.map(({ row, rows }) => row + rows - 1));
  const cells = new Array<number>(height * COLUMNS).fill(0);
  for (const { column, columns, row, rows } of places) {
    for (let y = row; y < row + rows; y++) {
      for (let x = column; x < column + columns; x++) cells[(y - 1) * COLUMNS + x - 1]++;
    }
  }
  return cells;
}

describe('composeWall', () => {
  it('alternates large and small photos on a wide screen', () => {
    expect(shape(composeWall(album(11), WIDE))).toEqual([
      [67, 2],
      [33, 1],
      [33, 1],
      [50, 1],
      [50, 1],
      [33, 1],
      [33, 1],
      [67, 2],
      [33, 1],
      [33, 1],
      [33, 1],
    ]);
  });

  it('puts one photo across a phone, then a pair', () => {
    expect(shape(composeWall(album(4), NARROW))).toEqual([
      [100, 1],
      [50, 1],
      [50, 1],
      [100, 1],
    ]);
  });

  it('fills the wall without holes or overlaps, whatever the album', () => {
    const shapes = [1.5, 2 / 3, 1, 1.78, 0.8, 1.5, 1.5, 3];
    for (let count = 0; count <= 50; count++) {
      const mixed = album(count).map((_, i) => ({ ratio: shapes[(i * 7) % shapes.length] }));
      for (const items of [album(count), album(count, tall), mixed]) {
        for (const rhythm of [WIDE, NARROW]) {
          const places = composeWall(items, rhythm);
          expect(places).toHaveLength(count);
          expect(coverage(places).every((times) => times === 1)).toBe(true);
        }
      }
    }
  });

  it('keeps the order: each photo starts to the right of the one before it, or below it', () => {
    const places = composeWall(album(30), WIDE);
    places.slice(1).forEach((place, i) => {
      const before = places[i];
      const right = place.column >= before.column + before.columns;
      const below = place.row >= before.row + before.rows;
      expect(right || below).toBe(true);
    });
  });

  it('leaves no photo alone at the end', () => {
    for (let count = 2; count <= 60; count++) {
      const places = composeWall(album(count), WIDE);
      expect(places.some(({ columns }) => columns === COLUMNS)).toBe(false);
    }
  });

  it('gives photos in a row the same height', () => {
    const items = [1.5, 2 / 3, 1.5, 1].map((ratio) => ({ ratio }));
    const places = composeWall(items, [4.667]);
    const heights = places.map(({ columns }, i) => columns / items[i].ratio);
    expect(Math.max(...heights) / Math.min(...heights)).toBeLessThan(1.03);
  });

  it('gives a featured photo the full width', () => {
    const items = album(7).map((item, i) => ({ ...item, featured: i === 3 }));
    const places = composeWall(items, WIDE);
    expect(places[3].columns).toBe(COLUMNS);
    expect(coverage(places).every((times) => times === 1)).toBe(true);
  });
});
