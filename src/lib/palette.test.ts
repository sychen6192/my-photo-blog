import { describe, expect, it } from 'vitest';
import { palette } from './palette.ts';

/** A photo with this many pixels of each colour. */
const photo = (...areas: [count: number, ...rgb: number[]][]) =>
  Uint8Array.from(
    areas.flatMap(([count, ...rgb]) => Array.from({ length: count }, () => rgb).flat()),
  );

describe('palette', () => {
  it('starts with a strong colour, even where most of the photo is grey', () => {
    const colors = palette(photo([700, 120, 120, 120], [250, 20, 20, 20], [50, 200, 40, 30]));
    expect(colors).toEqual(['#c8281e', '#787878', '#141414']);
  });

  it('prefers the larger of two colours that are equally strong', () => {
    expect(palette(photo([100, 200, 40, 30], [300, 200, 90, 30]))[0]).toBe('#c85a1e');
  });

  it('passes over a dark colour that would be lost on a dark page', () => {
    // A golden roof in a dark wood.
    expect(palette(photo([900, 24, 37, 26], [60, 200, 160, 106]))[0]).toBe('#c8a06a');
  });

  it('sorts the others from light to dark, and stops at six', () => {
    const greys = Array.from({ length: 12 }, (_, i) => i * 20 + 10);
    const colors = palette(
      photo([100, 0, 90, 200], ...greys.map((g): [number, ...number[]] => [10, g, g, g])),
    );
    expect(colors).toHaveLength(6);
    expect(colors[0]).toBe('#005ac8');
    const light = colors.slice(1).map((color) => parseInt(color.slice(1, 3), 16));
    expect(light).toEqual([...light].sort((a, b) => b - a));
  });

  it('counts colours that look alike as one', () => {
    expect(palette(photo([10, 64, 64, 64], [30, 68, 68, 68]))).toEqual(['#434343']);
  });

  it('returns nothing for nothing', () => {
    expect(palette(new Uint8Array())).toEqual([]);
  });
});
