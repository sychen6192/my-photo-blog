import { cloudflareImages, defineGallery, sanity } from './src/lib/config.ts';

export default defineGallery({
  url: 'https://gallery.imshao.dev',
  repository: 'https://github.com/sychen6192/my-photo-blog',

  // Albums, photos and every text on the site are edited in Sanity Studio.
  source: sanity({
    projectId: '8zsgrbmy',
    dataset: 'production',
    images: cloudflareImages('https://assets.imshao.dev'),
    studio: { locale: 'zh-TW' },
  }),

  // Used until "Site settings" is published in the Studio.
  site: {
    name: 'cloud.filmz',
    description: 'Fujifilm X-T50で撮った、旅と街の写真。',
    owner: 'cloud.filmz',
    locale: 'ja',
    theme: 'dark',
  },
});
