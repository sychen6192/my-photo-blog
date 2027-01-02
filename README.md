# my-photo-blog

[繁體中文](README.zh-TW.md)

An open-source gallery for photographers. Fast, static, and true to the colours of the photographs.

![The home page of cloud.filmz: a night photograph of Kobe harbour fills the screen, with the album's title in thin white type](docs/home.jpg)

See it live at [gallery.imshao.dev](https://gallery.imshao.dev).

## What you get

- **Albums that open like films.** Each cover fills the screen, on a phone too, and the next one slides over it.
- **A wall of photos without gaps.** Large and small photos take turns, worked out for any mix of wide and upright frames. In an album they are never cropped and never leave your order.
- **A viewer that behaves.** Swipe, pinch, arrow keys. The address follows the photo, so every photo can be shared and the back button works.
- **Black or white background.** One setting, and the whole site follows.
- **Titles in real type.** A light Mincho for Japanese, Chinese and Latin titles. Each page carries only the characters it needs, a few KB instead of 8 MB.
- **Camera data** from the files: exposure, camera, lens, date. GPS positions are never read.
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
       featured: true # gets the full width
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
  Sanity -->|webhook| Hook[Deploy Hook]
  Hook --> Build[Workers Builds]
  Sanity -->|albums, texts| Build
  Build --> Site[Static site on Workers]
  Studio <-->|photos, camera data| Importer[Importer Worker]
  Importer <--> R2[(R2 bucket)]
  R2 -->|resized on request| Site
```

Everything visitors read comes from Sanity. The repository holds only the connections.

1. **Sanity.** Create a project at [sanity.io/manage](https://www.sanity.io/manage) with a public dataset. Under _API_, add your site's address and `http://localhost:4321` as CORS origins with credentials allowed.
2. **R2.** Create a bucket, connect a custom domain to it, and [turn on image transformations](https://developers.cloudflare.com/images/optimization/transformations/overview/) for that domain.
3. **Connections.** Put the project ID and the bucket's domain in `gallery.config.ts`.
4. **Importer.** Put your bucket's name in `importer/wrangler.jsonc` and run `npm run deploy:importer`. Add the address it prints to `gallery.config.ts`. It uploads and lists photos only for people who can edit your Sanity project, and it never replaces a file.
5. **Site.** In the Cloudflare dashboard, create a Worker from your repository. Build command `npm run build`, deploy command `npx wrangler deploy`.
6. **Rebuild on publish.** In the Worker's settings, create a [Deploy Hook](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/) for `main`. In Sanity, add a webhook that sends a `POST` to it when a document is created, updated or deleted, with the filter `_type in ["album", "siteSettings"]`.

Then open `/admin` on your site:

- **Site settings** holds the name, description, About page, links, licence terms, language and background.
- **Albums** hold everything else. Fill in a title and an address, drop the photos in, click one of them as the cover, and publish. The site is up to date about a minute later.

Photos are uploaded as they are, sorted by file name, and their camera data is read from the files. If an upload is interrupted, drop the same photos again and only the missing ones are sent. Titles can be typed one by one, or pasted as a list with one line per photo. Photos that are in the bucket already can be added by folder.

Visitors see resized copies, but the originals in the bucket open for anyone who knows a file's name, and the numbers cameras give their files are easy to guess. Upload files at a size you are happy to share, or [control access to the originals](https://developers.cloudflare.com/images/optimization/transformations/control-origin-access/).

Cloudflare's free plan includes [5,000 image transformations a month](https://developers.cloudflare.com/images/pricing/). A photo uses up to five, one per size, and a cover two more for phones.

### Another image host

`images` in `gallery.config.ts` accepts any object with a `url` function:

```ts
images: {
  url: (key, { width, height, quality = 85 }) =>
    `https://img.example.com/${key}?w=${width}&q=${quality}${height ? `&h=${height}&fit=crop` : ''}`,
}
```

`height` is only set for covers on a phone, which are cropped to fill the screen.

## Change the look

- **Colours and sizes** are variables at the top of `src/styles/global.css`.
- **Title typeface:** install any font package that ships a TTF or OTF and change `FONT` in `src/lib/display-font.ts`.
- **Rhythm of the album pages:** `WIDE` and `NARROW` in `src/lib/wall.ts`.
- **Words and languages:** `src/lib/i18n.ts`.

## Commands

| Command                   | What it does                                         |
| ------------------------- | ---------------------------------------------------- |
| `npm run dev`             | Your gallery at `localhost:4321`, Studio at `/admin` |
| `npm run demo`            | The sample gallery                                   |
| `npm run build`           | Builds your gallery into `dist/`                     |
| `npm run check`           | Type checks                                          |
| `npm test`                | Unit tests                                           |
| `npm run test:e2e`        | Browser and accessibility tests on the demo          |
| `npm run format`          | Formats the code                                     |
| `npm run deploy:importer` | Deploys the importer Worker                          |

## Licence

The code is under the [MIT licence](LICENSE). You may use, change and sell it, including for client work, as long as the licence text stays with it.

- **Photographs** on gallery.imshao.dev and in the screenshots are © cloud.filmz and are not covered by the licence.
- **Sample pictures** in `content/albums` were generated by a script and are in the public domain ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)).
- **Typefaces:** Noto Serif JP and Inter, both under the [SIL Open Font License](https://openfontlicense.org).
- **Viewer:** [PhotoSwipe](https://photoswipe.com), MIT licence.

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
