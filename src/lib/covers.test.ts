import { describe, expect, it } from 'vitest';
import { pairCovers } from './covers.ts';

const LANDSCAPE = 3 / 2;
const PORTRAIT = 2 / 3;

describe('pairCovers', () => {
  it('hangs a large cover next to a small one and swaps them in the next row', () => {
    const shares = pairCovers([LANDSCAPE, LANDSCAPE, LANDSCAPE, LANDSCAPE, LANDSCAPE, LANDSCAPE]);
    const [large, small] = [7 / 12, 5 / 12];
    [large, small, small, large, large, small].forEach((share, i) =>
      expect(shares[i]).toBeCloseTo(share),
    );
  });

  it('fills every row, and the small cover is 5/7 as high whatever the shapes', () => {
    for (const pair of [
      [LANDSCAPE, PORTRAIT],
      [PORTRAIT, LANDSCAPE],
      [PORTRAIT, PORTRAIT],
      [2.7, 1],
    ]) {
      const [large, small] = pairCovers(pair);
      expect(large + small).toBeCloseTo(1);
      expect(small / pair[1] / (large / pair[0])).toBeCloseTo(5 / 7);
    }
  });

  it('makes an album left over as large as the others', () => {
    expect(pairCovers([LANDSCAPE])[0]).toBeCloseTo(7 / 12);
    expect(pairCovers([LANDSCAPE, LANDSCAPE, LANDSCAPE])[2]).toBeCloseTo(7 / 12);
  });
});
