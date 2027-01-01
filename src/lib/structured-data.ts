/** schema.org descriptions, which search engines use for image credits and the "Licensable" badge. */
import gallery from '#gallery';
import type { Album, Photo } from './albums.ts';
import type { Site } from './site.ts';

const absolute = (path: string) => new URL(path, gallery.url).href;
const person = (site: Site) => ({ '@type': 'Person', name: site.owner });

export function websiteData(site: Site) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: site.name,
    description: site.description,
    url: absolute('/'),
    inLanguage: site.locale,
    author: { ...person(site), sameAs: site.links.map((link) => link.url) },
  };
}

export function photoData(site: Site, photo: Photo, album: Album) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ImageObject',
    name: photo.title ?? photo.alt,
    url: absolute(photo.href),
    contentUrl: absolute(photo.large.src),
    width: photo.large.width,
    height: photo.large.height,
    ...(photo.takenAt && { dateCreated: photo.takenAt }),
    ...(album.location && { contentLocation: { '@type': 'Place', name: album.location } }),
    creator: person(site),
    creditText: site.owner,
    copyrightNotice: site.notice ?? site.t.notice(site.owner),
    license: absolute('/about/#licence'),
    acquireLicensePage: absolute('/about/#licence'),
  };
}

export function albumData(site: Site, album: Album) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ImageGallery',
    name: album.title,
    ...(album.summary && { description: album.summary }),
    url: absolute(album.href),
    author: person(site),
    ...(album.published && { datePublished: album.published }),
    image: album.photos.map((photo) => absolute(photo.large.src)),
  };
}
