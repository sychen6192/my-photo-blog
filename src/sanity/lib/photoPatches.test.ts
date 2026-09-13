import { describe, it, expect } from 'vitest';
import { moveTarget, captionValue } from './photoPatches';

const photos = [
  { _key: 'a', filename: 'tottori/1.JPG' },
  { _key: 'b', filename: 'tottori/2.JPG' },
  { _key: 'c', filename: 'tottori/3.JPG' },
];

describe('moveTarget', () => {
  it('moves an item up by anchoring before its predecessor', () => {
    expect(moveTarget(photos, 'b', -1)).toEqual({ anchorKey: 'a', position: 'before' });
  });

  it('moves an item down by anchoring after its successor', () => {
    expect(moveTarget(photos, 'b', 1)).toEqual({ anchorKey: 'c', position: 'after' });
  });

  it('returns null when the first item is moved up', () => {
    expect(moveTarget(photos, 'a', -1)).toBeNull();
  });

  it('returns null when the last item is moved down', () => {
    expect(moveTarget(photos, 'c', 1)).toBeNull();
  });

  it('returns null for a key that is not in the array', () => {
    expect(moveTarget(photos, 'zzz', -1)).toBeNull();
  });

  it('returns null when the neighbour has no _key to anchor to', () => {
    expect(moveTarget([{ _key: 'a' }, {}, { _key: 'c' }], 'c', -1)).toBeNull();
  });

  it('returns null for an empty array', () => {
    expect(moveTarget([], 'a', 1)).toBeNull();
  });
});

describe('captionValue', () => {
  it('trims surrounding whitespace', () => {
    expect(captionValue('  沙丘的黃昏 ')).toBe('沙丘的黃昏');
  });

  it('returns undefined for an empty string so the field is cleared', () => {
    expect(captionValue('')).toBeUndefined();
  });

  it('returns undefined for whitespace only', () => {
    expect(captionValue('   ')).toBeUndefined();
  });
});
