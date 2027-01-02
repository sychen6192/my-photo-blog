/**
 * For the `sizes` of an image. A phone with three pixels to a point gets by with two: nobody
 * sees the third one, and the files are a fraction of the size.
 */
const SHARP_PHONE = '(max-width: 500px) and (min-resolution: 2.5dppx)';

/** A photo as wide as the phone. */
export const LARGE_ON_PHONE = `${SHARP_PHONE} 60vw`;
/** One of two in a row. */
export const SMALL_ON_PHONE = `${SHARP_PHONE} 30vw`;
