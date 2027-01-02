# Changelog

## Unreleased

- New icons everywhere, from [Phosphor](https://phosphoricons.com).
- The icon of the site is larger on its tile and sharp on every screen. Phones have one for their home screen now.

## 3.0.0

A new layout, modelled on [Sam Becker’s photos](https://photos.sambecker.com).

- The home page shows every photo, one after the other, large and with a label beside it: title, camera, lens, album, settings, date, and the colours of the photo as a thin line. The name of an album stands where its photos begin, and leads to its page.
- There are two new pages, a grid of all photos (`/grid/`), again with the names of the albums, and a list of the albums (`/albums/`). Three icons at the top of every page lead to them. The header makes room while you scroll down and is back as soon as you scroll up.
- An album hangs in rows of four, two on a phone, with hardly any space in between.
- The page of a photo has its data beside it and the next twelve photos below. Escape leads back to the album.
- Large photos open the viewer. From the home page it goes on from one album to the next. On the page of a photo it closes on the page of the one you stopped at.
- After a reload with the viewer open, the back button no longer shows the wrong page.
- The light theme is plain white. The viewer has the same grey black as the dark theme.
- New typefaces: IBM Plex Mono for everything, and Instrument Serif or Noto Serif JP for the titles of photos.

## 2.0.0

A new design: quiet type, plenty of room, and nothing on top of a photo.

- The home page shows the albums in pairs, a large cover beside a small one. Covers are no longer cropped to fill the screen.
- Photos hang in rows of two large and three small ones, with a narrow gap between them.
- There are two themes, a light wall and a darkroom. "Background" in the site settings decides what visitors see first, and they can switch. Without that setting a gallery now starts out light; it used to be dark.
- The viewer shows whole captions. Camera data opens with the `I` key or the button beside the cross, and stays open from photo to photo.
- Converted focal lengths say so, for example `41mm equiv.`.
- On a phone, a tap right after a swipe is no longer lost, and screen readers can step through the photos.
- Each album needs two fewer image transformations. If you wrote your own `images.url`, it no longer gets a `height`.

## 1.1.0

- Photos can be dropped into an album in the Studio. Before, they had to be uploaded to the bucket in the Cloudflare dashboard first.
- Originals stay with the photographer. The Studio uploads copies of up to 3000 px, without the place and other details that cameras write into their files.
- The cover is chosen by clicking a photo instead of typing a file name.
- A list of titles can be pasted at once, and Return goes on to the next photo.
- Importing a folder works for albums of any size on Cloudflare's free plan.
- The checkbox that makes a photo large is visible again.
- The importer is part of the site's own Worker, so there is only one thing to deploy. To update, put the name of your bucket in `wrangler.jsonc`, remove `studio.importer` from `gallery.config.ts`, and delete the old Worker.

## 1.0.0

The first open-source release.

- New design: albums open on a full screen, photos hang on a wall without gaps, on black or white.
- Every photo has its own address, with a viewer for swiping, zooming and keyboard use.
- Site settings in the Studio: name, About page, links, licence terms, language and background.
- Albums can also be plain folders in the repository, without Sanity or Cloudflare.
- Interface in English, Japanese and Traditional Chinese.
- Licence data for search engines, an RSS feed and link previews.
- Importing a folder twice no longer creates duplicates, and photos can be marked to show large.
- The importer lists the bucket only for people who can edit the Sanity project. Before, anyone with its address could.
- Astro 7 and Sanity 7.
