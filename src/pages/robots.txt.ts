import type { APIRoute } from 'astro';
import gallery from '#gallery';

const lines = [
  'User-agent: *',
  'Allow: /',
  ...(gallery.source.type === 'sanity' ? ['Disallow: /admin'] : []),
  '',
  `Sitemap: ${gallery.url}/sitemap-index.xml`,
  '',
];

export const GET: APIRoute = () => new Response(lines.join('\n'));
