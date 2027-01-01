import { describe, expect, it } from 'vitest';
import { swipeDirection } from './gestures.ts';

const at = (clientX: number, clientY: number) => ({ clientX, clientY });

describe('swipeDirection', () => {
  it('goes forward when the finger moves left, and back when it moves right', () => {
    expect(swipeDirection(at(300, 200), at(200, 210), 390)).toBe(1);
    expect(swipeDirection(at(100, 200), at(200, 190), 390)).toBe(-1);
  });
  it('ignores short moves and scrolling', () => {
    expect(swipeDirection(at(200, 200), at(170, 200), 390)).toBe(0);
    expect(swipeDirection(at(200, 200), at(120, 320), 390)).toBe(0);
  });
  it("leaves the browser's own back gesture alone", () => {
    expect(swipeDirection(at(8, 200), at(200, 200), 390)).toBe(0);
    expect(swipeDirection(at(385, 200), at(200, 200), 390)).toBe(0);
  });
});
