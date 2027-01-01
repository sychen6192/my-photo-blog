/** Loads albums from folders of photos in this repository, and the About text from a file. */
import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Loader, LoaderContext } from 'astro/loaders';
import { z } from 'astro/zod';
import type { LocalSource, SiteSettings } from '../config.ts';
import { readExif } from '../exif.ts';
import { inspectAlbum } from '../inspect.ts';
import { photoId, titleFromSlug, uniqueIds } from '../text.ts';

const PHOTO = /\.(jpe?g|png|webp|avif)$/i;
const byName = new Intl.Collator('en', { numeric: true });

/** YAML reads `2026-10-11` as a date and `2026-10` as text. Both are fine here. */
const day = z.union([z.date().transform((d) => d.toISOString().slice(0, 10)), z.string()]);

/** What an album.md may say. Every field is optional. */
const frontmatter = z.strictObject({
  title: z.string().optional(),
  date: day.optional(),
  location: z.string().optional(),
  /** File name of the cover. The first photo is used otherwise. */
  cover: z.string().optional(),
  /** Keeps the album out of the built site. It still shows in development. */
  draft: z.boolean().default(false),
  /** Details per photo, by file name. */
  photos: z
    .record(
      z.string(),
      z.strictObject({
        title: z.string().optional(),
        alt: z.string().optional(),
        featured: z.boolean().optional(),
      }),
    )
    .default({}),
});

async function loadAlbum(root: string, folder: string, slug: string, context: LoaderContext) {
  const { store, parseData, renderMarkdown, logger } = context;
  const names = (await readdir(folder)).filter((name) => PHOTO.test(name)).sort(byName.compare);
  const page = path.join(folder, 'album.md');
  const markdown = existsSync(page) ? await readFile(page, 'utf8') : '';
  if (!names.length && !markdown) return;

  const rendered = await renderMarkdown(markdown);
  const parsed = frontmatter.safeParse(rendered.metadata?.frontmatter ?? {});
  if (!parsed.success) {
    throw new Error(
      `${path.relative(root, page)} has a mistake:\n${z.prettifyError(parsed.error)}`,
    );
  }
  const details = parsed.data;
  if (details.draft && import.meta.env.PROD) return;
  for (const name of [...Object.keys(details.photos), ...(details.cover ? [details.cover] : [])]) {
    if (!names.includes(name))
      logger.warn(`${path.relative(root, page)} mentions ${name}, which is not in the folder`);
  }

  const files = await Promise.all(
    names.map(async (name) => {
      const file = path.join(folder, name);
      const { mtimeMs, size } = await stat(file);
      return { name, version: `${name} ${mtimeMs} ${size}`, load: () => readFile(file) };
    }),
  );
  const images = await inspectAlbum(slug, files, context);
  const ids = uniqueIds(names.map(photoId));
  const photos = await Promise.all(
    names.map(async (name, i) => {
      const { width, height, ...camera } = /\.jpe?g$/i.test(name)
        ? await readExif(await files[i].load()).catch(
            () => ({}) as Awaited<ReturnType<typeof readExif>>,
          )
        : {};
      return {
        ...camera,
        ...images.photos[i],
        ...details.photos[name],
        id: ids[i],
        file: `./${name}`,
      };
    }),
  );

  const date =
    details.date ??
    photos
      .map((photo) => photo.takenAt)
      .sort()
      .at(-1)
      ?.slice(0, 10);
  const data = {
    title: details.title ?? titleFromSlug(slug),
    intro: rendered.html.trim(),
    date,
    location: details.location,
    published: date,
    sortKey: date ?? '',
    cover: photos[Math.max(0, names.indexOf(details.cover ?? ''))],
    photos,
    strip: images.strip,
  };
  // Image paths are resolved next to this file, whether or not it exists.
  const filePath = path.relative(root, page).split(path.sep).join('/');
  store.set({ id: slug, filePath, data: await parseData({ id: slug, data, filePath: page }) });
}

export function localAlbums({ albums: directory }: LocalSource): Loader {
  return {
    name: 'local-albums',
    async load(context) {
      const root = fileURLToPath(context.config.root);
      const base = path.resolve(root, directory);

      const loadAll = async () => {
        context.store.clear();
        if (!existsSync(base)) {
          context.logger.warn(`There is no ${directory} folder yet`);
          return;
        }
        const folders = (await readdir(base, { withFileTypes: true })).filter((entry) =>
          entry.isDirectory(),
        );
        for (const { name } of folders) await loadAlbum(root, path.join(base, name), name, context);
      };
      await loadAll();

      if (!context.watcher) return;
      context.watcher.add(base);
      let timer: NodeJS.Timeout | undefined;
      context.watcher.on('all', (_event, file) => {
        if (!file.startsWith(base + path.sep)) return;
        clearTimeout(timer);
        timer = setTimeout(
          () => loadAll().catch((error: unknown) => context.logger.error(String(error))),
          200,
        );
      });
    },
  };
}

export function localSite({ about }: LocalSource, settings: SiteSettings): Loader {
  return {
    name: 'local-site',
    async load({ config, store, parseData, renderMarkdown, watcher }) {
      const file = path.resolve(fileURLToPath(config.root), about);
      const update = async () => {
        const text = existsSync(file) ? await readFile(file, 'utf8') : '';
        const data = { ...settings, about: (await renderMarkdown(text)).html.trim() };
        store.set({ id: 'settings', data: await parseData({ id: 'settings', data }) });
      };
      await update();
      watcher?.add(file);
      watcher?.on('change', (changed) => {
        if (changed === file) void update();
      });
    },
  };
}
