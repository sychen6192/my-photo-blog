import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';

export const getStaticPaths = (async () => {
  const albums = await getCollection('albums');
  return albums
    .filter((album) => album.data.strip)
    .map((album) => ({ params: { slug: album.id }, props: { strip: album.data.strip } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ strip: string }> = ({ props }) =>
  new Response(Buffer.from(props.strip, 'base64'), { headers: { 'Content-Type': 'image/webp' } });
