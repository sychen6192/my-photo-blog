/**
 * Widths for the covers on the home page. They hang in pairs, a large one and a small one,
 * which swap sides from row to row. Nothing is cropped: each cover keeps its photo's shape,
 * and the widths are worked out so that a pair fills its row, one 5/7 as high as the other.
 */

/** Height of the small cover, next to the large one. */
const SMALL = 5 / 7;
/** Shape of the cover that is missing beside an album left over. */
const USUAL = 3 / 2;

/** What part of its row each cover takes, without the gap between them. */
export function pairCovers(ratios: number[]): number[] {
  return ratios.map((ratio, i) => {
    const onLeft = i % 2 === 0;
    const largeOnLeft = i % 4 < 2;
    const partner = ratios[onLeft ? i + 1 : i - 1];
    const large = partner === undefined || onLeft === largeOnLeft;
    const own = ratio * (large ? 1 : SMALL);
    const other = (partner ?? USUAL) * (large ? SMALL : 1);
    return own / (own + other);
  });
}
