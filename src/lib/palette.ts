/** Finds the colours that tell most about a photo. */

type Lab = [lightness: number, a: number, b: number];

/** To OKLab, where two colours are as far apart as they look. */
function toLab(rgb: number[]): Lab {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** From none of it to all of it. */
const share = (value: number) => Math.min(1, Math.max(0, value));

const toHex = (rgb: number[]) =>
  `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

/**
 * Up to `most` colours of a photo, given as red, green and blue for one pixel after the other.
 * The first is strong and covers much of the photo. Each of the others is far from those before
 * it, and they are sorted from light to dark.
 */
export function palette(pixels: Uint8Array, most = 6): string[] {
  // Pixels that look about alike count as one colour, their average.
  const groups = new Map<number, [red: number, green: number, blue: number, count: number]>();
  for (let i = 0; i + 2 < pixels.length; i += 3) {
    const [r, g, b] = pixels.subarray(i, i + 3);
    const key = ((r >> 4) << 8) | (g & 0xf0) | (b >> 4);
    const [red, green, blue, count] = groups.get(key) ?? [0, 0, 0, 0];
    groups.set(key, [red + r, green + g, blue + b, count + 1]);
  }
  const colors = [...groups.values()].map(([red, green, blue, count]) => {
    const rgb = [red / count, green / count, blue / count];
    // A small red sign says more about a photo than its size does.
    return { hex: toHex(rgb), lab: toLab(rgb), weight: count ** 0.35 };
  });

  /** How strong a colour is. Greys are weak, and so is what is almost black or white. */
  const strength = ([lightness, a, b]: Lab) =>
    (Math.hypot(a, b) + 0.02) * share((lightness - 0.15) / 0.3) * share((0.95 - lightness) / 0.15);
  /** How different two colours are, more by their hue than by their lightness. */
  const distance = (one: Lab, other: Lab) =>
    Math.hypot(0.4 * (one[0] - other[0]), one[1] - other[1], one[2] - other[2]);

  const chosen: typeof colors = [];
  while (chosen.length < Math.min(most, colors.length)) {
    const scores = colors.map(({ lab, weight }) => {
      const apart = Math.min(...chosen.map((other) => distance(lab, other.lab)));
      return weight * (chosen.length ? apart : strength(lab));
    });
    chosen.push(colors[scores.indexOf(Math.max(...scores))]);
  }
  const [first, ...others] = chosen;
  others.sort((a, b) => b.lab[0] - a.lab[0]);
  return first ? [first, ...others].map(({ hex }) => hex) : [];
}
