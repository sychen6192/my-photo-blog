# my-photo-blog

[繁體中文](README.zh-TW.md)

An open-source gallery for photographers. Fast, static, and true to the colours of the photographs.

![The home page of cloud.filmz: a large photo on a white wall, and beside it a label with its title, camera, lens, settings and date](docs/home.jpg)

See it live at [gallery.imshao.dev](https://gallery.imshao.dev).

## What you get

- **One photo at a time.** The home page goes from album to album and shows every photo large and whole, with its title, camera, lens and settings on a label beside it.
- **Three ways to look.** One by one, as a grid, or album by album. The three icons at the top switch between them.
- **Rows that fit.** The rows of an album are worked out for any mix of wide and upright frames. Photos are never cropped and never leave your order.
- **A page for every photo**, to share and to step through, with those that come next below it.
- **A viewer that behaves.** One photo in the dark with its caption below, and nothing on top of it. Swipe, pinch, arrow keys. The address follows the photo and the back button works.
- **The colours of each photo** as a thin line on its label, found when the site is built.
- **A light wall or a darkroom.** You choose what visitors see first, and they can switch.
- **Titles in real type.** Instrument Serif, and a light Mincho for Japanese and Chinese. Each page carries only the characters it needs instead of 8 MB.
- **Camera data** from the files: camera, lens, exposure, date. GPS positions are never read.
- **Ready for licensing.** Copyright and licence data on every photo for Google's "Licensable" badge, and a link to ask for permission.
- **For everyone.** Keyboard and screen reader support, checked with axe on every change. Works without JavaScript.
- Interface in English, Japanese and Traditional Chinese. RSS, sitemap and link previews included.

## Try it

You need [Node.js](https://nodejs.org) 22.23 or newer.

```sh
git clone https://github.com/sychen6192/my-photo-blog.git
cd my-photo-blog
npm install
npm run demo
```

Open <http://localhost:4321>. The demo needs no accounts.

## Make it yours

`gallery.config.ts` decides where your content comes from. There are two ways to run a gallery.

### With a folder of photos

The simplest way. Albums are folders, and the site can be hosted anywhere that serves static files.

1. Copy `gallery.config.example.ts` over `gallery.config.ts` and fill in your name and address.
2. Delete the sample albums in `content/albums` and add your own, one folder per album:

   ```
   content/albums/
     izu/
       album.md        optional
       DSCF3232.JPG
       DSCF3263.JPG
   ```

3. Describe the album in `album.md`. Every line is optional:

   ```md
   ---
   title: Izu
   date: 2026-02-14
   location: Kawazu, Japan
   cover: DSCF3232.JPG
   photos:
     DSCF3232.JPG:
       title: Under the cherry trees
       featured: true # gets a row of its own
     DSCF3263.JPG:
       alt: Pink blossoms against a blue sky
   ---

   One or two sentences about the trip.
   ```

   Photos appear in file name order. Titles and captions you wrote in Lightroom or Capture One are picked up from the files.

4. Write the About page in `content/about.md`.
5. Run `npm run build` and publish the `dist` folder.

### With Sanity and Cloudflare

This is how [gallery.imshao.dev](https://gallery.imshao.dev) runs. You write in a browser, photos stay in a bucket, and the site rebuilds itself when you publish.

```mermaid
flowchart LR
  Studio["Sanity Studio<br>/admin"] -->|publish| Sanity[(Sanity)]
  Studio -->|photos| Worker["Worker<br>static pages, /api"]
  Sanity -->|webhook| Hook[Deploy Hook]
  Hook --> Build[Workers Builds]
  Sanity -->|albums, texts| Build
  Build --> Worker
  Worker --> R2[(R2 bucket)]
  Worker -->|pages| Visitors
  R2 -->|photos, resized on request| Visitors
```

Everything visitors read comes from Sanity. The repository holds only the connections.

1. **Sanity.** Create a project at [sanity.io/manage](https://www.sanity.io/manage) with a public dataset. Under _API_, add your site's address and `http://localhost:4321` as CORS origins with credentials allowed.
2. **R2.** Create a bucket, connect a custom domain to it, and [turn on image transformations](https://developers.cloudflare.com/images/optimization/transformations/overview/) for that domain.
3. **Connections.** Put the project ID and the bucket's domain in `gallery.config.ts`, and the bucket's name in `wrangler.jsonc`.
4. **Site.** In the Cloudflare dashboard, create a Worker from your repository. Build command `npm run build`, deploy command `npx wrangler deploy`.
5. **Rebuild on publish.** In the Worker's settings, create a [Deploy Hook](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/) for `main`. In Sanity, add a webhook that sends a `POST` to it when a document is created, updated or deleted, with the filter `_type in ["album", "siteSettings"]`.

Then open `/admin` on your site:

- **Site settings** holds the name, description, About page, links, licence terms, language and background.
- **Albums** hold everything else. Fill in a title and an address, drop the photos in, click one of them as the cover, and publish. The site is up to date about a minute later.

Photos are sorted by file name, and their camera data is read from the files. If an upload is interrupted, drop the same photos again and only the missing ones are sent. Titles can be typed one by one, or pasted as a list with one line per photo. Photos that are in the bucket already can be added by folder.

**Your originals stay with you.** Anyone can download what lies in the bucket, so the Studio scales photos down to 3000 px in your browser before it uploads them, without the place or other details that cameras write into their files. Photos up to that size are uploaded unchanged. `studio.uploadSize` in `gallery.config.ts` sets another size. If you fill the bucket in some other way, choose files you are happy to share.

Cloudflare's free plan includes [5,000 image transformations a month](https://developers.cloudflare.com/images/pricing/). A photo uses up to seven: five sizes, a link preview, and a small copy to measure it. That is enough for about 700 photos.

### Another image host

`images` in `gallery.config.ts` accepts any object with a `url` function:

```ts
images: {
  url: (key, { width, quality = 85 }) => `https://img.example.com/${key}?w=${width}&q=${quality}`,
}
```

## Change the look

- **Colours and sizes** are variables at the top of `src/styles/global.css`. [DESIGN.md](DESIGN.md) has the reasons behind them, in Chinese.
- **Title typeface:** the Latin one is at the top of the same file. For Japanese and Chinese, install any font package that ships a TTF or OTF and change `FONT` in `src/lib/display-font.ts`.
- **Icon of the site:** `favicon.svg`, `favicon.ico` and `apple-touch-icon.png` in `public`.
- **Photos in a row:** `WALL` in `src/lib/wall.ts`.
- **Words and languages:** `src/lib/i18n.ts`.

## Commands

| Command            | What it does                                         |
| ------------------ | ---------------------------------------------------- |
| `npm run dev`      | Your gallery at `localhost:4321`, Studio at `/admin` |
| `npm run demo`     | The sample gallery                                   |
| `npm run build`    | Builds your gallery into `dist/`                     |
| `npm run check`    | Type checks                                          |
| `npm test`         | Unit tests                                           |
| `npm run test:e2e` | Browser and accessibility tests on the demo          |
| `npm run format`   | Formats the code                                     |

## Licence

The code is under the [MIT licence](LICENSE). You may use, change and sell it, including for client work, as long as the licence text stays with it.

- **Photographs** on gallery.imshao.dev and in the screenshots are © cloud.filmz and are not covered by the licence.
- **Sample pictures** in `content/albums`, their camera data included, were generated by a script and are in the public domain ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)).
- **Typefaces:** IBM Plex Mono, Instrument Serif and Noto Serif JP, all under the [SIL Open Font License](https://openfontlicense.org).
- **Layout:** modelled on [Sam Becker’s photos](https://photos.sambecker.com). The code is this project’s own.
- **Icons:** [Phosphor](https://phosphoricons.com), MIT licence.
- **Viewer:** [PhotoSwipe](https://photoswipe.com), MIT licence.

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
