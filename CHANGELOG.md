# Changelog

## Unreleased

- The home page shows every photo. One large cover opens it, another one on every visit, and below it hang all albums, newest first, with little space between the photos.
- Photos open in the viewer right from the home page, and it goes on from one album to the next.
- On the home page the header stays at the top and names the album on screen.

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
