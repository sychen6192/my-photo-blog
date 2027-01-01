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

/**
 * Whether a title reads well set top to bottom, as on the cover of a Japanese
 * photo book. Only short titles made of kana, kanji or hangul do; Latin letters
 * and digits would lie on their side.
 */
export function readsVertically(title: string): boolean {
  return (
    [...title].length <= 12 &&
    /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー々〆、。・「」『』　]+$/u.test(
      title,
    )
  );
}

/** Lets an album's title move from the home page to the album's page. */
export function titleTransition(slug: string): string {
  return `view-transition-name:title-${slug.replace(/[^\p{L}\p{N}]+/gu, '-')}`;
}
