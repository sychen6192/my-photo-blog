import { fileURLToPath } from 'node:url';
import sitemap from '@astrojs/sitemap';
import type { AstroIntegration } from 'astro';
import { defineConfig } from 'astro/config';
import type { GalleryConfig } from './src/lib/config.ts';

// GALLERY_CONFIG builds another gallery from the same code, for example the demo.
const file = new URL(process.env.GALLERY_CONFIG || 'gallery.config.ts', import.meta.url);
const { default: gallery }: { default: GalleryConfig } = await import(/* @vite-ignore */ file.href);
const { source } = gallery;

const integrations: AstroIntegration[] = [
  sitemap({ filter: (page) => !/^\/(admin|404)\b/.test(new URL(page).pathname) }),
];

// The Studio at /admin needs React. Galleries without Sanity stay free of both.
if (source.type === 'sanity') {
  const { default: react } = await import('@astrojs/react');
  const { default: sanity } = await import('@sanity/astro');
  integrations.push(
    react(),
    sanity({
      projectId: source.projectId,
      dataset: source.dataset,
      useCdn: false,
      studioBasePath: '/admin',
    }),
  );
}

export default defineConfig({
  site: gallery.url,
  output: 'static',
  integrations,
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  vite: {
    resolve: { alias: { '#gallery': fileURLToPath(file) } },
    // `astro dev` does not run the Worker, so the Studio on your computer uses the live one.
    server: { proxy: { '/api': { target: gallery.url, changeOrigin: true } } },
  },
});
