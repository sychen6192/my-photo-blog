import { describe, expect, it } from 'vitest';
import { shortDate } from './i18n.ts';

describe('shortDate', () => {
  it('writes a month or a day with dots', () => {
    expect(shortDate('2026-12', 'month')).toBe('2026.12');
    expect(shortDate('2026-12-23', 'month')).toBe('2026.12');
    expect(shortDate('2026-12-23T18:23:05', 'day')).toBe('2026.12.23');
  });

  it('leaves out what is not a date', () => {
    expect(shortDate('Spring 2026', 'month')).toBe('');
  });
});
