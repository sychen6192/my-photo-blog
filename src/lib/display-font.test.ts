import { describe, expect, it } from 'vitest';
import { displayFont, titleFont } from './display-font.ts';

/** As many different characters as the titles of a whole gallery have. */
const MANY = Array.from({ length: 120 }, (_, i) => String.fromCodePoint(0x4e00 + i)).join('');

describe('displayFont', () => {
  it('leaves Latin titles to the Latin typeface', async () => {
    expect(await displayFont('Crossing, 4 am')).toBe('');
  });

  it('puts the characters of a few titles into the page', async () => {
    const css = await displayFont('夜の海');
    expect(css).toContain('url(data:font/woff2;base64,');
    expect(css.length).toBeLessThan(5000);
  });

  it('refers to a file where many titles are shown', async () => {
    const file = titleFont(MANY);
    expect(await displayFont(MANY)).toContain(`url(/fonts/${file?.name}.woff2)`);
  });
});

describe('titleFont', () => {
  it('gives the file a new name when the characters change, and only then', () => {
    expect(titleFont(`${MANY}${MANY} at night`)?.name).toBe(titleFont(MANY)?.name);
    expect(titleFont(`${MANY}海`)?.name).not.toBe(titleFont(MANY)?.name);
  });
});
