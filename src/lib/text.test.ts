import { describe, expect, it } from 'vitest';
import { photoId, plainText, shorten, titleFromSlug, typeWidth, uniqueIds } from './text.ts';

describe('photoId', () => {
  it('uses the file name without folder or extension', () => {
    expect(photoId('tottori/DSCF4717.JPG')).toBe('dscf4717');
    expect(photoId('01 First light (edit).jpg')).toBe('01-first-light-edit');
  });
  it('keeps letters from any script', () => {
    expect(photoId('京都/金閣 2.jpg')).toBe('金閣-2');
  });
  it('never returns an empty id', () => {
    expect(photoId('---.jpg')).toBe('photo');
  });
});

describe('uniqueIds', () => {
  it('numbers repeats without colliding with real names', () => {
    expect(uniqueIds(['a', 'a', 'a-2', 'b'])).toEqual(['a', 'a-2', 'a-2-2', 'b']);
  });
});

describe('titleFromSlug', () => {
  it('reads as a title', () => {
    expect(titleFromSlug('ridge-lines')).toBe('Ridge lines');
  });
});

describe('plainText', () => {
  it('drops tags and decodes entities', () => {
    expect(plainText('<p>Salt &amp; <em>sand</em></p>\n<p>Two</p>')).toBe('Salt & sand Two');
  });
  it('does not turn escaped markup into markup twice', () => {
    expect(plainText('<p>&amp;lt;b&amp;gt;</p>')).toBe('&lt;b&gt;');
  });
});

describe('shorten', () => {
  it('leaves short text alone and cuts long text at a word', () => {
    expect(shorten('short')).toBe('short');
    expect(shorten('one two three four five', 15)).toBe('one two three…');
  });
  it('cuts text without spaces at the limit', () => {
    expect(shorten('あ'.repeat(20), 10)).toBe(`${'あ'.repeat(9)}…`);
  });
});

describe('typeWidth', () => {
  it('counts kanji, kana and hangul as square and Latin letters as about half', () => {
    expect(typeWidth('関西旅行')).toBeCloseTo(4, 0);
    expect(typeWidth('제주도')).toBeCloseTo(3, 0);
    expect(typeWidth('Ridge lines')).toBeCloseTo(6, 0);
  });
});
