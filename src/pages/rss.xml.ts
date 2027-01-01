import rss from '@astrojs/rss';
import gallery from '#gallery';
import { getAlbums } from '../lib/albums.ts';
import { getSite } from '../lib/site.ts';

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export async function GET() {
  const site = await getSite();
  const albums = await getAlbums();
  return rss({
    title: site.name,
    description: site.description,
    site: gallery.url,
    customData: `<language>${site.locale.toLowerCase()}</language>`,
    items: albums.map((album) => ({
      title: album.title,
      link: album.href,
      pubDate: album.published ? new Date(album.published) : undefined,
      description: album.summary || undefined,
      content: album.cover
        ? `<p><img src="${escape(album.cover.preview.src)}" alt="${escape(album.cover.alt)}"></p>${album.intro}`
        : album.intro || undefined,
    })),
  });
}
