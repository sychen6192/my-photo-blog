/** Shared looks of the Studio's own inputs. The variables follow the Studio's theme. */
import type { CSSProperties } from 'react';

export const accent = '#2276fc';
export const border = { color: 'var(--card-border-color, #333)' };
const line = `1px solid ${border.color}`;

export const note: CSSProperties = {
  color: 'var(--card-muted-fg-color, #aaa)',
  fontSize: 13,
  lineHeight: 1.5,
};

export const field: CSSProperties = {
  boxSizing: 'border-box',
  minWidth: 0,
  padding: '6px 10px',
  border: line,
  borderRadius: 4,
  background: 'var(--card-bg-color, #1a1a1a)',
  color: 'var(--card-fg-color, #fff)',
  fontSize: 14,
};

const base: CSSProperties = {
  padding: '8px 16px',
  border: '1px solid transparent',
  borderRadius: 4,
  fontSize: 13,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
};

export const button = {
  main: { ...base, background: accent, color: '#fff' },
  plain: {
    ...base,
    borderColor: border.color,
    background: 'transparent',
    color: 'var(--card-fg-color, #fff)',
  },
} satisfies Record<string, CSSProperties>;
