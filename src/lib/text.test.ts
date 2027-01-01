import { describe, expect, it } from 'vitest';
import { photoId, plainText, readsVertically, shorten, titleFromSlug, uniqueIds } from './text.ts';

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

describe('readsVertically', () => {
  it('accepts short Japanese, Chinese and Korean titles', () => {
    for (const title of ['関西旅行', '鳥取の旅', '伊豆行', 'ラーメン', '台灣東岸', '제주도']) {
      expect(readsVertically(title)).toBe(true);
    }
  });
  it('rejects Latin letters, digits and long titles', () => {
    for (const title of ['Ridge lines', 'BE KOBE', '京都2026', 'あ'.repeat(13), '']) {
      expect(readsVertically(title)).toBe(false);
    }
  });
});
