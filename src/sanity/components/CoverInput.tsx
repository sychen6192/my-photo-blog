/** The cover of an album: click one of its photos instead of typing its file name. */
import { set, useFormValue, type StringInputProps } from 'sanity';
import type { PhotoLike } from '../lib/photoPatches';
import { t } from '../strings';
import { accent } from './styles';
import { thumbnail } from './thumbnail';

export function CoverInput(props: StringInputProps) {
  const photos = ((useFormValue(['photos']) ?? []) as PhotoLike[]).filter((p) => p.filename);
  const cover = props.value || photos[0]?.filename;
  /** The cover can also be a file that is not in the album. Then its name is all there is to show. */
  const listed = photos.some(({ filename }) => filename === cover);

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {photos.length > 0 && (
        <div
          role="group"
          aria-label={t.cover}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))',
            gap: 6,
            maxHeight: 212,
            padding: 3,
            overflowY: 'auto',
          }}
        >
          {photos.map(({ _key, filename, title }) => (
            <button
              key={_key}
              type="button"
              aria-pressed={filename === cover}
              aria-label={String(title ?? filename)}
              title={String(title ?? filename)}
              disabled={props.readOnly}
              onClick={() => props.onChange(set(filename))}
              style={{
                aspectRatio: '3 / 2',
                padding: 0,
                border: 'none',
                outline: filename === cover ? `3px solid ${accent}` : undefined,
                background: 'transparent',
                cursor: 'pointer',
              }}
            >
              <img
                src={thumbnail(filename!)}
                alt=""
                loading="lazy"
                style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </button>
          ))}
        </div>
      )}
      {!listed && props.renderDefault(props)}
    </div>
  );
}
