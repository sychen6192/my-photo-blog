/** The photo list of an album in the Studio: adds many photos at once and edits titles in place. */
import { useCallback } from 'react';
import { insert, set, unset, type ArrayOfObjectsInputProps } from 'sanity';
import { moveTarget, type PhotoLike } from '../lib/photoPatches';
import { t } from '../strings';
import { AddPhotos } from './AddPhotos';
import { PhotoRow } from './PhotoRow';
import { note } from './styles';

export function BatchPhotoInput({ onChange, readOnly, value }: ArrayOfObjectsInputProps) {
  const photos = (value ?? []) as PhotoLike[];

  const handleCaptionCommit = useCallback(
    (key: string, caption: string | undefined) => {
      if (!key) return;
      const path = [{ _key: key }, 'title'];
      onChange(caption === undefined ? unset(path) : set(caption, path));
    },
    [onChange],
  );

  const handleCaptionsPaste = useCallback(
    (key: string, titles: string[]) => {
      const start = photos.findIndex((photo) => photo._key === key);
      onChange(
        titles.flatMap((title, i) => {
          const _key = photos[start + i]?._key;
          return _key ? [set(title, [{ _key }, 'title'])] : [];
        }),
      );
    },
    [onChange, photos],
  );

  const handleFeature = useCallback(
    (key: string, featured: boolean) => {
      if (!key) return;
      const path = [{ _key: key }, 'featured'];
      onChange(featured ? set(true, path) : unset(path));
    },
    [onChange],
  );

  const handleRemove = useCallback(
    (key: string) => {
      if (key && window.confirm(t.confirmRemove)) onChange(unset([{ _key: key }]));
    },
    [onChange],
  );

  const handleMove = useCallback(
    (key: string, direction: -1 | 1) => {
      const target = moveTarget(photos, key, direction);
      const item = photos.find((photo) => photo._key === key);
      if (!target || !item) return;
      // Taking the photo out and putting it back beside its neighbour keeps edits made
      // elsewhere in the list, which writing the whole array would overwrite.
      onChange([
        unset([{ _key: key }]),
        insert([item], target.position, [{ _key: target.anchorKey }]),
      ]);
    },
    [onChange, photos],
  );

  return (
    <div>
      <AddPhotos photos={photos} readOnly={readOnly} onChange={onChange} />
      {photos.length > 0 && <div style={note}>{t.count(photos.length)}</div>}
      {photos.map((photo, i) => (
        <PhotoRow
          key={photo._key ?? i}
          photo={photo}
          isFirst={i === 0}
          isLast={i === photos.length - 1}
          onCaptionCommit={handleCaptionCommit}
          onCaptionsPaste={handleCaptionsPaste}
          onFeature={handleFeature}
          onRemove={handleRemove}
          onMove={handleMove}
        />
      ))}
    </div>
  );
}
