# CLAUDE.md

Guidance for Claude Code (claude.ai/code) in this repository.

## Commands

- `npm run dev`: the owner's gallery at `localhost:4321`, with Sanity Studio at `/admin`
- `npm run demo`: the sample gallery, which needs no network or accounts
- `npm run build` / `npm run demo:build`: static build into `dist/`
- `npm run check`: type checks (on the demo, plus the Worker). Expect 0 errors.
- `npm test`: Vitest, `src/**/*.test.ts` and `worker/**/*.test.ts`
- `npm run test:e2e`: Playwright and axe on the demo. Set `CHROMIUM_PATH` to use an installed Chromium.
- `npm run format`: Prettier. CI fails on unformatted code.

Node 22.23 or newer. `GALLERY_CONFIG=<file>` builds with another config; `scripts/demo.mjs` uses it.

## Architecture

A static Astro site (`output: 'static'`, no adapter), deployed to Cloudflare Workers as plain assets (`wrangler.jsonc`). Only `/api/*`, which the Studio uses for photos, runs code. A push to `main` deploys both, and it is live: ask first.

**Nothing an owner may want to change is hard-coded.** Texts and settings live in Sanity; `gallery.config.ts` holds the connections, and `site` in it is only a fallback until "Site settings" is published.

### Content flow

1. `gallery.config.ts` picks a source: `sanity({...})` or `local()`. Import it as `#gallery`. It is loaded by the build, the pages and the Studio in the browser, so `src/lib/config.ts` must not import Node modules.
2. `src/content.config.ts` defines two collections, `albums` and `site`. Their loaders are in `src/lib/sources/`:
   - `sanity.ts` queries the public dataset over HTTP. Settings come from the document `siteSettings`, field by field on top of the config.
   - `local.ts` reads `content/albums/<slug>/` (`album.md` and images) and `content/about.md`.
3. `src/lib/inspect.ts` measures every photo (shape, average colour, strongest colours). Results are cached in the content store until a photo changes. Hosted photos are measured on a 400px copy; sizes stored by the Studio win.
4. Pages call `getAlbums()` (`src/lib/albums.ts`) and `getSite()` (`src/lib/site.ts`). Never read `gallery.site` in a page.

Publishing in Sanity calls a Cloudflare Deploy Hook on `main`, which rebuilds the site.

### Pages

- `/`: every photo of every album, large and one after the other, newest album first (`date`, or else when the album was created). `AlbumBar.astro` names each album where its photos begin, and the label (`Label.astro`) stands to the right and to the left of them in turns
- `/grid/`: the same photos small and whole, in squares, under the name of their album too
- `/albums/`: the description of the site, a few facts and the covers
- `/albums/<slug>/`: the introduction, then the photos in rows (`Wall.astro`). `src/lib/wall.ts` finds the rows at build time, and CSS variables on each photo carry the widths
- `/albums/<slug>/<photo>/`: one page per photo with the next twelve below it, and the target of every shared link
- `/fonts/<hash>.woff2`, `/rss.xml`, `/robots.txt`: generated

The viewer (`src/scripts/viewer.ts`, PhotoSwipe) opens on top of the page. `data-enlarge` marks the photos that open it, and `data-slide` (`src/lib/slide.ts`) those it goes through, which on the page of a photo is the whole album. It keeps the address in step with the photo, and closes on the page of a photo that is not large on this one. Camera data comes from `data-camera` and stays closed until a visitor asks for it. A hidden copy of the label measures the room each photo's text needs, so the text never touches the photo.

`src/lib/display-font.ts` cuts the Japanese and Chinese title typeface down to the characters in a page's `display` prop. One title is inlined, and those of a whole gallery come as a file. A `.title` that is missing from that prop falls back to a system font. The Latin title typeface is in `global.css`.

`src/lib/palette.ts` finds the colours on a photo's label at build time. Raise `EDITION` in `inspect.ts` whenever that or anything else it measures changes.

The setting `theme` is what visitors see first. They can switch it in `Header.astro`, and a script in the head of `Base.astro` applies their choice before the first paint.

### Studio

Schema in `src/sanity/schemaTypes/`: `album`, and `siteSettings`, a single document. Labels are in `src/sanity/strings.ts` (en, zh-TW). `BatchPhotoInput` replaces the default list for `album.photos`, with `AddPhotos` for uploads above it, and `CoverInput` shows the album's photos to choose from. Their logic is in `src/sanity/lib/` and tested. The Studio resets form elements, so give a native checkbox its `appearance` back.

The Studio refuses changes while it has no live connection (`onChange` throws), which a large upload can cause. `AddPhotos` holds photos back until it is there again.

Field names are part of the live data. Add fields, do not rename or remove them.

### Worker

`worker/index.ts` connects the Studio with the R2 bucket. It lists a folder, reads the camera data from the first 128 KB of a photo, and stores new photos, one per request because the free plan allows 10 ms of CPU time. It never replaces a file. Only editors get an answer: `src/sanity/lib/bucket.ts` leaves a ticket in Sanity, and the Worker looks for it (`src/lib/ticket.ts`). Keep it that way, because folders can hold photos that are not published yet.

The bucket is public, so originals must not go there. `src/sanity/lib/prepare.ts` scales photos down in the browser (`studio.uploadSize`) and leaves their metadata out. The camera data is read from the original before that, with `src/lib/exif.ts`.

`astro dev` does not run the Worker. It passes `/api` on to the live site.

## Design rules

The layout follows [photos.sambecker.com](https://photos.sambecker.com), which the owner chose. Look there before adding something of your own. `DESIGN.md` has the values, the reasons and the differences.

- Two themes, and the owner chose both grounds: plain white (`light`, which this gallery opens with) and a grey black (`dark`). No off-white, no pure black. The photographs are the only colour, and the thin line on a label shows theirs. The viewer is dark in both.
- No filters, rounded corners, shadows or accent colour. Nothing lies over a photo, no text and no shade. Under the pointer it gets a thin line around it, no more.
- Photos are never cropped, covers included, and those in an album keep their order.
- The titles of photos are set in Instrument Serif, and in light Mincho for Japanese and Chinese. Everything else is set in IBM Plex Mono and the system's own font. No other typefaces.
- Icons come from Phosphor in its light weight, at 24px or 16px (`Icon.astro`). The icon of the site is the owner's choice, so keep its drawing and colours. `favicon.ico` and `apple-touch-icon.png` in `public` are made from `favicon.svg`.
- Every control is at least 44px high and has a visible focus. Motion respects `prefers-reduced-motion`.
- Colours, spacing (`--space-*`), type (`font: var(--type-*)`) and easing are variables in `src/styles/global.css`. Use them, and nothing in between. Plain CSS, no framework. Layouts change at 760px and 1200px. Check 390, 768 and 1440px in both themes.
- Visitor-facing text goes in `src/lib/i18n.ts` in every language.
