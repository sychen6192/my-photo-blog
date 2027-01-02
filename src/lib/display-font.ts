/**
 * The title typeface, cut down to the characters a page needs.
 *
 * A full Japanese font is about 8 MB. A few titles need 3 to 20 KB, small enough
 * to travel inside the page, so titles appear in the right type from the start.
 */
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import subset from 'subset-font';

/** To use another typeface, install its package and point this at a TTF or OTF file. */
const FONT = '@expo-google-fonts/noto-serif-jp/300Light/NotoSerifJP_300Light.ttf';

let source: Promise<Buffer> | undefined;
const made = new Map<string, Promise<string>>();

/** CSS that defines `Gallery Display` for the given text. */
export function displayFont(text: string): Promise<string> {
  const characters = [...new Set(text.replace(/\s/g, ''))].sort().join('');
  if (!characters) return Promise.resolve('');

  let css = made.get(characters);
  if (!css) {
    css = (async () => {
      source ??= readFile(createRequire(path.resolve('package.json')).resolve(FONT));
      const font = await subset(await source, characters, { targetFormat: 'woff2' });
      return `@font-face{font-family:"Gallery Display";font-display:block;src:url(data:font/woff2;base64,${font.toString('base64')}) format("woff2")}`;
    })();
    made.set(characters, css);
  }
  return css;
}
