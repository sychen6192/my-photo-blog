/** Adds photos to an album: new files, or a folder that is in the bucket already. */
import { useEffect, useRef, useState } from 'react';
import {
  getPublishedId,
  insert,
  set,
  setIfMissing,
  useClient,
  useFormValue,
  type ArrayOfObjectsInputProps,
} from 'sanity';
import gallery from '#gallery';
import {
  inOrder,
  planImport,
  planUpload,
  uploadFolder,
  type Job,
  type Problem,
} from '../lib/addPhotos';
import { withBucket, type Bucket } from '../lib/bucket';
import { mergeImport, type ImportedPhoto, type PhotoLike } from '../lib/photoPatches';
import { oneAtATime, readPhoto, shrink } from '../lib/prepare';
import { t } from '../strings';
import { accent, border, button, field, note } from './styles';

const uploadSize = gallery.source.type === 'sanity' ? gallery.source.studio.uploadSize : 0;
/** Enough to keep the line busy while the next photo is scaled down. */
const AT_ONCE = 3;
const shrinkNext = oneAtATime(shrink);

interface Props {
  photos: PhotoLike[];
  readOnly?: boolean;
  onChange: ArrayOfObjectsInputProps['onChange'];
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

/**
 * The Studio refuses changes while it has no live connection, which a large upload on a slow
 * line can cause. The photos that arrive in the meantime wait here instead of getting lost.
 */
async function whenConnected(change: () => void, signal: AbortSignal): Promise<void> {
  while (!signal.aborted) {
    try {
      return change();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Takes a photo to the bucket if it is not there yet, and finds out what is known about it. */
async function bring(bucket: Bucket, job: Job): Promise<ImportedPhoto | Problem> {
  const { filename, file, upload } = job;
  try {
    if (!file) return await bucket.read(filename);
    if (upload) {
      const copy = await shrinkNext(file, uploadSize).catch(() => undefined);
      if (!copy) return { name: filename, reason: 'unreadable' };
      await bucket.upload(filename, copy, file.size);
    }
    return { filename, ...(await readPhoto(file, uploadSize)) };
  } catch (error) {
    return { name: filename, reason: reasonOf(error) };
  }
}

export function AddPhotos({ photos, readOnly, onChange }: Props) {
  const client = useClient({ apiVersion: '2026-06-01' });
  const albumId = getPublishedId(String(useFormValue(['_id'])));
  const folder = uploadFolder(photos, useFormValue(['slug', 'current']) as string | undefined);

  const picker = useRef<HTMLInputElement>(null);
  const running = useRef<AbortController | undefined>(undefined);
  const [progress, setProgress] = useState<{ done: number; total: number } | undefined>();
  const [message, setMessage] = useState('');
  const [problems, setProblems] = useState<Problem[]>([]);
  const [hovering, setHovering] = useState(false);
  const [source, setSource] = useState('');
  const busy = progress !== undefined;

  // Opening another album stops the work, so that no photo lands in the wrong one.
  // What has arrived by then is in the album.
  useEffect(() => () => running.current?.abort(), [albumId]);

  // The browser asks before it closes the page in the middle of an upload.
  useEffect(() => {
    if (!busy) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [busy]);

  /** Every photo joins the album as soon as it is there, so an interruption costs little. */
  const add = async (plan: (bucket: Bucket) => Promise<{ jobs: Job[]; problems: Problem[] }>) => {
    const { signal } = (running.current = new AbortController());
    let [added, filled] = [0, 0];
    setMessage('');
    setProblems([]);
    setProgress({ done: 0, total: 0 });

    const place = (photo: ImportedPhoto) => {
      const merge = mergeImport(photos, [photo]);
      onChange([
        setIfMissing([]),
        ...merge.filled.flatMap(({ key, fields }) =>
          Object.entries(fields).map(([name, value]) => set(value, [{ _key: key }, name])),
        ),
        ...(merge.added.length ? [insert(merge.added.map(toItem), 'after', [-1])] : []),
      ]);
      added += merge.added.length;
      filled += merge.filled.length;
    };

    try {
      let placed = Promise.resolve();
      await withBucket(client, signal, async (bucket) => {
        const { jobs, problems: refused } = await plan(bucket);
        let done = 0;
        setProblems(refused);
        setProgress({ done, total: jobs.length });
        await inOrder(
          jobs,
          AT_ONCE,
          (job) => bring(bucket, job),
          (result) => {
            if (signal.aborted) return;
            setProgress({ done: ++done, total: jobs.length });
            if ('reason' in result) setProblems((list) => [...list, result]);
            else placed = placed.then(() => whenConnected(() => place(result), signal));
          },
        );
      });
      await placed;
      setMessage(t.added(added, filled));
    } catch (error) {
      setMessage(signal.aborted ? t.added(added, filled) : t.addFailed(reasonOf(error)));
    } finally {
      setProgress(undefined);
    }
  };

  const upload = (files: FileList) => {
    // The list empties as soon as the picker is reset, so it has to be copied.
    const chosen = [...files];
    if (!folder || !chosen.length) return;
    void add(async (bucket) => planUpload(photos, await bucket.list(folder), folder, chosen));
  };

  const importFolder = () => {
    const prefix = source.trim().replace(/\/*$/, '/');
    if (prefix === '/') return setMessage(t.needFolder);
    void add(async (bucket) => {
      const stored = await bucket.list(prefix);
      if (!stored.length) throw new Error(t.nothingFound(prefix));
      return { jobs: planImport(photos, stored), problems: [] };
    });
  };

  const ready = !busy && !readOnly && folder !== undefined;

  return (
    <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
      <div
        style={{
          display: 'grid',
          gap: 8,
          justifyItems: 'center',
          padding: '28px 16px',
          border: `1px dashed ${hovering ? accent : border.color}`,
          borderRadius: 4,
          textAlign: 'center',
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setHovering(ready);
        }}
        onDragLeave={() => setHovering(false)}
        onDrop={(event) => {
          event.preventDefault();
          setHovering(false);
          if (ready) upload(event.dataTransfer.files);
        }}
      >
        {progress ? (
          <>
            <div
              role="progressbar"
              aria-label={t.adding}
              aria-valuenow={progress.done}
              aria-valuemax={progress.total}
              style={{ width: '100%', maxWidth: 320, height: 4, background: border.color }}
            >
              <div
                style={{
                  width: `${progress.total ? (100 * progress.done) / progress.total : 0}%`,
                  height: '100%',
                  background: accent,
                  transition: 'width 0.3s',
                }}
              />
            </div>
            <div style={note}>{t.progress(progress.done, progress.total)}</div>
            <button type="button" style={button.plain} onClick={() => running.current?.abort()}>
              {t.stop}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              style={{ ...button.main, opacity: ready ? 1 : 0.5 }}
              onClick={() => picker.current?.click()}
              disabled={!ready}
            >
              {t.choose}
            </button>
            <div style={note}>{folder ? t.dropHint(folder, uploadSize) : t.needAddress}</div>
            <input
              ref={picker}
              type="file"
              accept="image/jpeg"
              multiple
              hidden
              onChange={(event) => {
                if (event.target.files) upload(event.target.files);
                event.target.value = '';
              }}
            />
          </>
        )}
      </div>

      <div style={note} role="status">
        {message}
      </div>
      {problems.length > 0 && (
        <ul style={{ ...note, margin: 0, paddingInlineStart: 18 }}>
          {problems.map(({ name, reason }, i) => (
            <li key={i}>
              {name}: {t.reasons[reason as keyof typeof t.reasons] ?? reason}
            </li>
          ))}
        </ul>
      )}

      <details style={note}>
        <summary style={{ cursor: 'pointer' }}>{t.fromBucket}</summary>
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <input
            style={{ ...field, flex: 1 }}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            placeholder={t.folder}
            aria-label={t.folder}
          />
          <button
            type="button"
            style={{ ...button.plain, opacity: busy || readOnly ? 0.5 : 1 }}
            onClick={importFolder}
            disabled={busy || readOnly}
          >
            {t.import}
          </button>
        </div>
      </details>
    </div>
  );
}
