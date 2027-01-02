import { describe, it, expect } from 'vitest';
import { captionValue, mergeImport, moveTarget, pastedTitles } from './photoPatches';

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

describe('mergeImport', () => {
  const file = { filename: 'tottori/1.JPG', camera: 'FUJIFILM X-T50', width: 7728, height: 5152 };

  it('adds only files that are not in the album yet', () => {
    const fresh = { filename: 'tottori/4.JPG', title: 'New' };
    expect(mergeImport(photos, [fresh])).toEqual({ added: [fresh], filled: [] });
  });

  it('fills in what an older import left out', () => {
    expect(mergeImport(photos, [file])).toEqual({
      added: [],
      filled: [{ key: 'a', fields: { camera: 'FUJIFILM X-T50', width: 7728, height: 5152 } }],
    });
  });

  it('never overwrites what is already there, and leaves titles alone', () => {
    const edited = [
      { _key: 'a', filename: 'tottori/1.JPG', camera: 'My camera', width: 1, height: 1 },
    ];
    expect(mergeImport(edited, [{ ...file, title: 'From the file' }])).toEqual({
      added: [],
      filled: [],
    });
  });

  it('adds everything to an empty album', () => {
    expect(mergeImport([], [file]).added).toEqual([file]);
  });
});

describe('pastedTitles', () => {
  it('takes one title per line and skips empty lines', () => {
    expect(pastedTitles('生田神社\r\n\n 南京町の夜 \n')).toEqual(['生田神社', '南京町の夜']);
  });

  it('drops the numbers or bullets of a list', () => {
    expect(pastedTitles('1. 生田神社\n2. 南京町')).toEqual(['生田神社', '南京町']);
    expect(pastedTitles('- 生田神社\n- 南京町')).toEqual(['生田神社', '南京町']);
  });

  it('leaves titles alone that happen to start with a number', () => {
    expect(pastedTitles('21. Century Museum\nKanazawa')).toEqual([
      '21. Century Museum',
      'Kanazawa',
    ]);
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
