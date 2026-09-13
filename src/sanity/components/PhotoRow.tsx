import React, { useCallback, useEffect, useRef, useState } from 'react';
import { imgUrl } from '../../lib/image';
import { captionValue, type PhotoLike } from '../lib/photoPatches';

/** 停止輸入多久之後才寫回 Sanity。避免每個按鍵都送一次 patch。 */
const COMMIT_DELAY_MS = 400;
const THUMB_WIDTH = 160;

export interface PhotoRowProps {
  photo: PhotoLike;
  isFirst: boolean;
  isLast: boolean;
  onCaptionCommit: (key: string, value: string | undefined) => void;
  onRemove: (key: string) => void;
  onMove: (key: string, direction: -1 | 1) => void;
}

const rowStyle: React.CSSProperties = {
  display: 'flex',
  gap: 12,
  alignItems: 'flex-start',
  padding: '10px 0',
  borderBottom: '1px solid var(--card-border-color, #333)',
};

const thumbStyle: React.CSSProperties = {
  width: 80,
  height: 80,
  objectFit: 'cover',
  borderRadius: 4,
  background: 'var(--card-bg-color, #1a1a1a)',
  flexShrink: 0,
};

const captionStyle: React.CSSProperties = {
  width: '100%',
  marginTop: 6,
  padding: '6px 10px',
  borderRadius: 4,
  border: '1px solid var(--card-border-color, #333)',
  background: 'var(--card-bg-color, #1a1a1a)',
  color: 'var(--card-fg-color, #fff)',
  fontSize: 14,
};

const metaStyle: React.CSSProperties = {
  fontSize: 11,
  color: 'var(--card-muted-fg-color, #aaa)',
  wordBreak: 'break-all',
};

const iconButtonStyle: React.CSSProperties = {
  width: 26,
  height: 26,
  borderRadius: 4,
  border: '1px solid var(--card-border-color, #333)',
  background: 'transparent',
  color: 'var(--card-fg-color, #fff)',
  fontSize: 13,
  lineHeight: 1,
  cursor: 'pointer',
};

export function PhotoRow({ photo, isFirst, isLast, onCaptionCommit, onRemove, onMove }: PhotoRowProps) {
  const key = photo._key ?? '';
  const filename = typeof photo.filename === 'string' ? photo.filename : '';
  const title = typeof photo.title === 'string' ? photo.title : undefined;

  const [draft, setDraft] = useState(title ?? '');
  const [thumbFailed, setThumbFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** 最近一次由本列送出的值;用來分辨「文件從別處被改了」與「自己剛存的回音」。 */
  const lastSent = useRef<string | undefined>(title);

  // 文件在別的地方被改動(例如另一台裝置、重新匯入)時才覆蓋草稿,避免打字打到一半被洗掉。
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

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      setDraft(raw);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => commit(raw), COMMIT_DELAY_MS);
    },
    [commit],
  );

  const handleBlur = useCallback(() => {
    clearTimeout(timer.current);
    commit(draft);
  }, [commit, draft]);

  const meta = [photo.camera, photo.lens, photo.exif].filter((v) => typeof v === 'string' && v).join(' · ');

  return (
    <div style={rowStyle}>
      {thumbFailed || !filename ? (
        <div style={{ ...thumbStyle, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'var(--card-muted-fg-color, #aaa)' }}>
          載不到
        </div>
      ) : (
        <img
          src={imgUrl(filename, THUMB_WIDTH)}
          alt={filename}
          loading="lazy"
          style={thumbStyle}
          onError={() => setThumbFailed(true)}
        />
      )}

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...metaStyle, fontFamily: 'monospace' }}>{filename || '(沒有檔名)'}</div>
        {meta && <div style={metaStyle}>{meta}</div>}
        <input
          style={captionStyle}
          value={draft}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder="說明(選填)"
          aria-label={`${filename} 的說明`}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <button type="button" style={iconButtonStyle} onClick={() => onMove(key, -1)} disabled={isFirst} title="往上移" aria-label="往上移">
          ↑
        </button>
        <button type="button" style={iconButtonStyle} onClick={() => onMove(key, 1)} disabled={isLast} title="往下移" aria-label="往下移">
          ↓
        </button>
        <button type="button" style={iconButtonStyle} onClick={() => onRemove(key)} title="刪除這張" aria-label="刪除這張">
          ✕
        </button>
      </div>
    </div>
  );
}
