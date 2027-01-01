import { cloudflareImages, defineGallery, sanity } from './src/lib/config.ts';

export default defineGallery({
  url: 'https://gallery.imshao.dev',
  repository: 'https://github.com/sychen6192/my-photo-blog',

  // Albums, photos and every text on the site are edited in Sanity Studio.
  source: sanity({
    projectId: '8zsgrbmy',
    dataset: 'production',
    images: cloudflareImages('https://assets.imshao.dev'),
    studio: {
      locale: 'zh-TW',
      importer: 'https://my-photo-blog-importer.qazxsw9295.workers.dev',
    },
  }),

  // Used until "Site settings" is published in the Studio.
  site: {
    name: 'cloud.filmz',
    description: 'Fujifilm X-T50 street photography journal — Tokyo, Taipei, and beyond.',
    owner: 'cloud.filmz',
    locale: 'ja',
  },
});
