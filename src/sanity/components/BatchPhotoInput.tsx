/** The photo list of an album in the Studio: imports whole folders and edits titles in place. */
import React, { useCallback, useState } from 'react';
import { insert, set, setIfMissing, unset, type ArrayOfObjectsInputProps } from 'sanity';
import gallery from '#gallery';
import { mergeImport, moveTarget, type ImportedPhoto, type PhotoLike } from '../lib/photoPatches';
import { t } from '../strings';
import { PhotoRow } from './PhotoRow';

const IMPORTER_KEY = 'photoBlog.importerUrl';
const defaultImporter = gallery.source.type === 'sanity' ? gallery.source.studio.importer : '';

const border = '1px solid var(--card-border-color, #333)';
const muted = 'var(--card-muted-fg-color, #aaa)';

const styles = {
  box: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    marginBottom: 12,
    padding: 12,
    border,
    borderRadius: 4,
  },
  input: {
    boxSizing: 'border-box',
    minWidth: 0,
    padding: '6px 10px',
    border,
    borderRadius: 4,
    background: 'var(--card-bg-color, #1a1a1a)',
    color: 'var(--card-fg-color, #fff)',
    fontSize: 14,
  },
  button: {
    padding: '6px 14px',
    border: 'none',
    borderRadius: 4,
    background: '#2276fc',
    color: '#fff',
    fontSize: 13,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
  },
  note: { color: muted, fontSize: 13 },
} satisfies Record<string, React.CSSProperties>;

function storedImporter(): string {
  try {
    return localStorage.getItem(IMPORTER_KEY) ?? defaultImporter;
  } catch {
    return defaultImporter;
  }
}

async function fetchFolder(importer: string, folder: string): Promise<ImportedPhoto[]> {
  const url = `${importer.replace(/\/+$/, '')}/import?prefix=${encodeURIComponent(folder)}`;
  const response = await fetch(url);
  const body = (await response.json().catch(() => ({}))) as {
    photos?: ImportedPhoto[];
    error?: string;
  };
  if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
  return body.photos ?? [];
}

/** Leaves out the fields that have no place in the document. */
function toItem({ filename, title, camera, lens, exif, takenAt, width, height }: ImportedPhoto) {
  const fields = { filename, title, camera, lens, exif, takenAt, width, height };
  return {
    _key: crypto.randomUUID(),
    _type: 'photo',
    ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value != null)),
  };
}

export function BatchPhotoInput({ onChange, value }: ArrayOfObjectsInputProps) {
  const photos = (value ?? []) as PhotoLike[];
  const [importer, setImporter] = useState(storedImporter);
  const [folder, setFolder] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const handleImporter = (event: React.ChangeEvent<HTMLInputElement>) => {
    setImporter(event.target.value);
    try {
      localStorage.setItem(IMPORTER_KEY, event.target.value);
    } catch {
      // Storage is blocked: the address lasts until the page closes.
    }
  };

  const handleImport = async () => {
    const address = importer.trim();
    const prefix = folder.trim();
    if (!address) return setMessage(t.needImporter);
    if (!prefix) return setMessage(t.needFolder);

    setBusy(true);
    setMessage(t.importing);
    try {
      const files = await fetchFolder(address, prefix);
      if (!files.length) return setMessage(t.nothingFound(prefix));

      const { added, filled } = mergeImport(photos, files);
      onChange([
        setIfMissing([]),
        ...filled.flatMap(({ key, fields }) =>
          Object.entries(fields).map(([name, field]) => set(field, [{ _key: key }, name])),
        ),
        ...(added.length ? [insert(added.map(toItem), 'after', [-1])] : []),
      ]);
      setMessage(t.imported(added.length, filled.length));
    } catch (error) {
      setMessage(t.importFailed(error instanceof Error ? error.message : String(error)));
    } finally {
      setBusy(false);
    }
  };

  const handleCaptionCommit = useCallback(
    (key: string, caption: string | undefined) => {
      if (!key) return;
      const path = [{ _key: key }, 'title'];
      onChange(caption === undefined ? unset(path) : set(caption, path));
    },
    [onChange],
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
      <div style={styles.box}>
        <label style={{ ...styles.note, fontSize: 12 }}>
          {t.importer}
          <input
            style={{ ...styles.input, width: '100%', marginTop: 4 }}
            type="url"
            value={importer}
            onChange={handleImporter}
            placeholder="https://my-photo-blog-importer.example.workers.dev"
          />
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            style={{ ...styles.input, flex: 1 }}
            value={folder}
            onChange={(event) => setFolder(event.target.value)}
            placeholder={t.folder}
            aria-label={t.folder}
          />
          <button
            type="button"
            style={{ ...styles.button, opacity: busy ? 0.6 : 1 }}
            onClick={handleImport}
            disabled={busy}
          >
            {t.import}
          </button>
        </div>
        <div style={styles.note} role="status">
          {message}
        </div>
      </div>

      <div style={styles.note}>{photos.length ? t.count(photos.length) : t.empty}</div>
      {photos.map((photo, i) => (
        <PhotoRow
          key={photo._key ?? i}
          photo={photo}
          isFirst={i === 0}
          isLast={i === photos.length - 1}
          onCaptionCommit={handleCaptionCommit}
          onFeature={handleFeature}
          onRemove={handleRemove}
          onMove={handleMove}
        />
      ))}
    </div>
  );
}
