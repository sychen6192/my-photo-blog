import React, { useCallback, useEffect, useRef, useState } from 'react';
import { captionValue, pastedTitles, type PhotoLike } from '../lib/photoPatches';
import { t } from '../strings';
import { accent, border, field } from './styles';
import { thumbnail } from './thumbnail';

/** How long after the last key press a title is saved. One patch per letter would be too many. */
const COMMIT_DELAY_MS = 400;

export interface PhotoRowProps {
  photo: PhotoLike;
  isFirst: boolean;
  isLast: boolean;
  onCaptionCommit: (key: string, value: string | undefined) => void;
  onCaptionsPaste: (key: string, titles: string[]) => void;
  onFeature: (key: string, featured: boolean) => void;
  onRemove: (key: string) => void;
  onMove: (key: string, direction: -1 | 1) => void;
}

const line = `1px solid ${border.color}`;
const muted = 'var(--card-muted-fg-color, #aaa)';

const styles = {
  row: {
    display: 'flex',
    gap: 12,
    alignItems: 'flex-start',
    padding: '10px 0',
    borderBottom: line,
  },
  thumb: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 120,
    height: 80,
    objectFit: 'contain',
    background: 'var(--card-bg-color, #1a1a1a)',
    color: muted,
    fontSize: 11,
  },
  caption: { ...field, width: '100%', marginTop: 6 },
  meta: { color: muted, fontSize: 11, wordBreak: 'break-all' },
  check: { display: 'inline-flex', gap: 6, alignItems: 'center', marginTop: 6, fontSize: 13 },
  /** The Studio's own styles take the box away. */
  box: { appearance: 'auto', width: 16, height: 16, margin: 0, accentColor: accent },
  button: {
    width: 28,
    height: 28,
    border: line,
    borderRadius: 4,
    background: 'transparent',
    color: 'var(--card-fg-color, #fff)',
    fontSize: 13,
    lineHeight: 1,
    cursor: 'pointer',
  },
} satisfies Record<string, React.CSSProperties>;

export function PhotoRow(props: PhotoRowProps) {
  const { photo, isFirst, isLast, onFeature, onRemove, onMove } = props;
  const { onCaptionCommit, onCaptionsPaste } = props;
  const key = photo._key ?? '';
  const filename = photo.filename ?? '';
  const title = typeof photo.title === 'string' ? photo.title : undefined;

  const [draft, setDraft] = useState(title ?? '');
  const [thumbFailed, setThumbFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** The value this row sent last, to tell a change made elsewhere from the echo of its own. */
  const lastSent = useRef<string | undefined>(title);

  // Replace the draft only when the title changed somewhere else, so typing is never interrupted.
  useEffect(() => {
    if (title !== lastSent.current) {
      lastSent.current = title;
      setDraft(title ?? '');
    }
  }, [title]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const commit = useCallback(
    (raw: string) => {
      const next = captionValue(raw);
      if (next === lastSent.current) return;
      lastSent.current = next;
      onCaptionCommit(key, next);
    },
    [key, onCaptionCommit],
  );

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    setDraft(raw);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(raw), COMMIT_DELAY_MS);
  };

  const handleBlur = () => {
    clearTimeout(timer.current);
    commit(draft);
  };

  /** A list of titles goes to this photo and the ones after it, one line each. */
  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const titles = pastedTitles(event.clipboardData.getData('text'));
    if (titles.length < 2) return;
    event.preventDefault();
    clearTimeout(timer.current);
    onCaptionsPaste(key, titles);
  };

  /** Return goes on to the next photo, but not while it confirms a word in an input method. */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // Safari has finished the word by now, and only the code 229 gives it away.
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    const row = event.currentTarget.closest('[data-photo]');
    row?.nextElementSibling?.querySelector<HTMLInputElement>('input')?.focus();
  };

  const thumb = filename ? thumbnail(filename) : undefined;
  const meta = [photo.camera, photo.lens, photo.exif].filter(Boolean).join(', ');

  return (
    <div style={styles.row} data-photo>
      {thumb && !thumbFailed ? (
        <img
          src={thumb}
          alt={title ?? filename}
          loading="lazy"
          style={styles.thumb}
          onError={() => setThumbFailed(true)}
        />
      ) : (
        <div style={styles.thumb}>{t.noThumbnail}</div>
      )}

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={styles.meta}>{filename || t.noFilename}</div>
        {meta && <div style={styles.meta}>{meta}</div>}
        <input
          style={styles.caption}
          value={draft}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={t.caption}
          aria-label={t.captionFor(filename)}
        />
        <label style={styles.check} title={t.featuredHelp}>
          <input
            type="checkbox"
            style={styles.box}
            checked={photo.featured === true}
            onChange={(event) => onFeature(key, event.target.checked)}
          />
          {t.featured}
        </label>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <button
          type="button"
          style={styles.button}
          onClick={() => onMove(key, -1)}
          disabled={isFirst}
          title={t.up}
          aria-label={t.up}
        >
          ↑
        </button>
        <button
          type="button"
          style={styles.button}
          onClick={() => onMove(key, 1)}
          disabled={isLast}
          title={t.down}
          aria-label={t.down}
        >
          ↓
        </button>
        <button
          type="button"
          style={styles.button}
          onClick={() => onRemove(key)}
          title={t.remove}
          aria-label={t.remove}
        >
          ✕
        </button>
      </div>
    </div>
  );
}
