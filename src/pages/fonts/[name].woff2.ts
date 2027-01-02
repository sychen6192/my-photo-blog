/** The title typeface for the home page, which shows the titles of all photos. */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getTitles } from '../../lib/albums.ts';
import { titleFont } from '../../lib/display-font.ts';

export const getStaticPaths = (async () => {
  const font = titleFont(await getTitles());
  return font ? [{ params: { name: font.name } }] : [];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async () => {
  const font = titleFont(await getTitles());
  return new Response(new Uint8Array((await font?.load()) ?? []));
};
