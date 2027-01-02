/** Small text helpers without dependencies. */

/** A URL segment from a file name: `tottori/DSCF4717.JPG` becomes `dscf4717`. */
export function photoId(path: string): string {
  const name = path.split('/').pop() ?? path;
  return (
    name
      .replace(/\.[^.]+$/, '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'photo'
  );
}

/** Makes ids unique by adding -2, -3 and so on to repeats. */
export function uniqueIds(ids: string[]): string[] {
  const used = new Set<string>();
  return ids.map((id) => {
    let unique = id;
    for (let n = 2; used.has(unique); n++) unique = `${id}-${n}`;
    used.add(unique);
    return unique;
  });
}

/** `ridge-lines` becomes `Ridge lines`, for folders without a title. */
export function titleFromSlug(slug: string): string {
  const words = slug.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
};

/** Readable text from rendered HTML, for descriptions and feeds. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (entity) => ENTITIES[entity])
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cuts a description at a whole word or character, for meta tags. */
export function shorten(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${space > max * 0.6 ? cut.slice(0, space) : cut}…`;
}

const SQUARE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uff60ー]/u;

/** Rough width of a title in ems, to size it so that it fits. Latin letters are about half as wide as kanji. */
export function typeWidth(title: string): number {
  return [...title].reduce((width, character) => width + (SQUARE.test(character) ? 1.02 : 0.56), 0);
}

/** Names an album's picture, so that it travels from one page to the next. */
export function albumTransition(slug: string): string {
  return `view-transition-name:album-${slug.replace(/[^\p{L}\p{N}]+/gu, '-')}`;
}
