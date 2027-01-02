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
3. `src/lib/inspect.ts` measures every photo (shape, average colour). Results are cached in the content store until a photo changes. Hosted photos are measured on a 400px copy; sizes stored by the Studio win.
4. Pages call `getAlbums()` (`src/lib/albums.ts`) and `getSite()` (`src/lib/site.ts`). Never read `gallery.site` in a page.

Publishing in Sanity calls a Cloudflare Deploy Hook on `main`, which rebuilds the site.

### Pages

- `/`: one large cover (`Opening.astro`), another one on every visit, then every photo of every album, newest album first (`date`, or else when the album was created). A short script picks the cover before the first paint. `src/scripts/home.ts` names the album that is on screen in the header, which stays at the top on this page only
- `/albums/<slug>/`: the title and introduction, the photos, then a link to the next album. `src/lib/wall.ts` finds the rows for each kind of screen at build time, `ALBUM` here and `HOME` on the home page; CSS variables on each `Frame` carry the widths
- `/albums/<slug>/<photo>/`: one page per photo, and the target of every shared link
- `/rss.xml`, `/robots.txt`: generated

The viewer (`src/scripts/viewer.ts`, PhotoSwipe) opens on top of the page, for all photos inside `Viewer.astro`, and keeps the address in step with the photo. Camera data comes from `data-camera` on each `Frame` and stays closed until a visitor asks for it. A hidden copy of the label measures the room each photo's text needs, so the text never touches the photo.

`src/lib/display-font.ts` cuts the title typeface down to the characters in a page's `display` prop and inlines it. Text set in `--serif` that is missing from that prop falls back to a system font.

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

`DESIGN.md` has the values and the reasons.

- Two themes: a gallery wall (`light`) and a darkroom (`dark`, which this gallery opens with). The photographs are the only colour. The viewer is dark in both.
- No filters, rounded corners, shadows or accent colour. Nothing lies over a photo, no text and no shade. Under the pointer it gets a thin line around it, no more. The one exception is the grey light behind the large photo of a dark home page.
- Photos are never cropped, covers included, and those in an album keep their order.
- Titles are set in light Mincho, those on the home page in semi-bold Inter. Dates, counts and camera data are set in DM Mono, everything else in Inter and the system's own font. No other typefaces.
- Every control is at least 44px high and has a visible focus. Motion respects `prefers-reduced-motion`.
- Colours, spacing (`--space-*`), type (`font: var(--type-*)`) and easing are variables in `src/styles/global.css`. Use them, and nothing in between. Plain CSS, no framework. Layouts change at 760px and 1200px, and the rows on the home page also at 1680px. Check 390, 768 and 1440px in both themes.
- Visitor-facing text goes in `src/lib/i18n.ts` in every language.
