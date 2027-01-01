interface Point {
  clientX: number;
  clientY: number;
}

/** Shortest swipe that counts, in pixels. */
const DISTANCE = 50;
/** Swipes that start this close to the side belong to the browser's own "back" gesture. */
const EDGE = 24;

/** 1 for a swipe to the next photo (finger moves left), -1 for the previous one, 0 for anything else. */
export function swipeDirection(start: Point, end: Point, screenWidth: number): -1 | 0 | 1 {
  if (start.clientX < EDGE || start.clientX > screenWidth - EDGE) return 0;
  const dx = end.clientX - start.clientX;
  const dy = end.clientY - start.clientY;
  if (Math.abs(dx) < DISTANCE || Math.abs(dx) <= Math.abs(dy) * 1.5) return 0;
  return dx > 0 ? -1 : 1;
}
