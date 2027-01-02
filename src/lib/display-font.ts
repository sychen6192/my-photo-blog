/**
 * The typeface of Japanese and Chinese titles, cut down to the characters a page needs.
 *
 * A full Japanese font is about 8 MB. One title needs 5 KB, small enough to travel inside the
 * page, so it appears in the right type from the start. The titles of a whole gallery can need
 * more than 100 KB. Those come as a file, which the browser keeps.
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import subset from 'subset-font';

/** To use another typeface, install its package and point this at a TTF or OTF file. */
const FONT = '@expo-google-fonts/noto-serif-jp/300Light/NotoSerifJP_300Light.ttf';
/** As many characters as a few titles have. */
const FEW = 80;

let source: Promise<Buffer> | undefined;
const made = new Map<string, Promise<Buffer>>();

/** What the Latin title typeface in global.css does not have. Titles are shown in capitals. */
function missing(text: string): string {
  return [...new Set(text.toUpperCase().replace(/[\s\u0020-\u00ff]/g, ''))].sort().join('');
}

function cut(characters: string): Promise<Buffer> {
  let font = made.get(characters);
  if (!font) {
    source ??= readFile(createRequire(path.resolve('package.json')).resolve(FONT));
    font = source.then((file) => subset(file, characters, { targetFormat: 'woff2' }));
    made.set(characters, font);
  }
  return font;
}

/** The file for a page with many titles. Its name changes with the characters in it. */
export function titleFont(text: string): { name: string; load: () => Promise<Buffer> } | undefined {
  const characters = missing(text);
  if (characters.length <= FEW) return undefined;
  const name = createHash('sha256').update(FONT).update(characters).digest('hex').slice(0, 12);
  return { name, load: () => cut(characters) };
}

/** CSS that defines `Gallery Display` for the given text. */
export async function displayFont(text: string): Promise<string> {
  const characters = missing(text);
  if (!characters) return '';
  const file = titleFont(text);
  const [url, display] = file
    ? [`/fonts/${file.name}.woff2`, 'swap']
    : [`data:font/woff2;base64,${(await cut(characters)).toString('base64')}`, 'block'];
  return `@font-face{font-family:"Gallery Display";font-display:${display};src:url(${url}) format("woff2")}`;
}
