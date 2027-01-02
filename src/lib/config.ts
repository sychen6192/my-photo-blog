/**
 * Everything a gallery.config.ts can contain.
 *
 * The build, the pages and the Studio (in the browser) all load the config,
 * so nothing in this file may import Node modules.
 */
import type { Locale } from './i18n.ts';

export type Theme = 'dark' | 'light';

export interface ImageRequest {
  /** Width in pixels. Hosts must never enlarge a smaller original. */
  width: number;
  /** Only set for covers on a phone: crop to this shape, around the centre. */
  height?: number;
  /** 1 to 100. */
  quality?: number;
  /** `auto` lets the host pick AVIF or WebP for the visitor's browser. */
  format?: 'auto' | 'jpeg';
}

/** Turns a photo's key into a URL for a resized copy. */
export interface ImageHost {
  url(key: string, request: ImageRequest): string;
}

export interface LocalSource {
  type: 'local';
  /** Folder that holds one subfolder per album. */
  albums: string;
  /** Markdown file with the text of the About page. */
  about: string;
}

export interface SanitySource {
  type: 'sanity';
  projectId: string;
  dataset: string;
  images: ImageHost;
  studio: {
    /** Language of the field names in the Studio. */
    locale: 'en' | 'zh-TW';
    /**
     * Photos are scaled down to this many pixels on their longer side before they go online,
     * because anyone can download what is there. The site shows up to 2400.
     */
    uploadSize: number;
  };
}

/** What visitors read about the gallery. */
export interface SiteSettings {
  /** Shown in the header, page titles and feeds. */
  name: string;
  /** One or two sentences for search results and link previews. */
  description: string;
  /** Whose photographs these are, for the copyright line and the image metadata. */
  owner: string;
  /** Language of the interface. */
  locale: Locale;
  /** What visitors see first. They can switch it for themselves. */
  theme: Theme;
  /** Profiles and other sites, shown in the footer. */
  links: { label: string; url: string }[];
  /** Replaces the standard text about copyright. */
  notice?: string;
  /**
   * Where to ask for permission to use a photo: a `mailto:` address or a form.
   * `{title}` and `{url}` are replaced with the photo's own. Empty hides the link.
   */
  request?: string;
}

export interface GalleryConfig {
  /** Public address, without a trailing slash. */
  url: string;
  /** Public repository, linked from the About page. */
  repository?: string;
  /** Where albums, photos and texts come from. */
  source: LocalSource | SanitySource;
  /**
   * With Sanity, the gallery's own texts are edited in the Studio, and these are
   * only used until "Site settings" is published there. A local gallery has no
   * Studio, so it keeps them here.
   */
  site: SiteSettings;
}

type OptionalSetting = 'links' | 'theme';
type SiteOptions = Omit<SiteSettings, OptionalSetting> &
  Partial<Pick<SiteSettings, OptionalSetting>>;

export function defineGallery(
  options: Omit<GalleryConfig, 'site'> & { site: SiteOptions },
): GalleryConfig {
  const url = options.url.replace(/\/+$/, '');
  if (!/^https?:\/\//.test(url)) {
    throw new Error(`gallery.config.ts: url must start with https:// (got "${options.url}")`);
  }
  return { ...options, url, site: { theme: 'light', links: [], ...options.site } };
}

/** Albums are folders of photos in this repository. */
export function local(options: Partial<Omit<LocalSource, 'type'>> = {}): LocalSource {
  return { type: 'local', albums: 'content/albums', about: 'content/about.md', ...options };
}

/** Albums and texts are written in Sanity; the photos live on an image host. */
export function sanity(
  options: Omit<SanitySource, 'type' | 'studio'> & { studio?: Partial<SanitySource['studio']> },
): SanitySource {
  return {
    type: 'sanity',
    ...options,
    studio: { locale: 'en', uploadSize: 3000, ...options.studio },
  };
}

/**
 * Photos in an R2 bucket (or any origin) behind a Cloudflare zone with image
 * transformations switched on.
 */
export function cloudflareImages(baseUrl: string): ImageHost {
  const base = baseUrl.replace(/\/+$/, '');
  return {
    url(key, { width, height, quality = 85, format = 'auto' }) {
      const path = key.split('/').map(encodeURIComponent).join('/');
      const size = height ? `width=${width},height=${height},fit=crop` : `width=${width}`;
      return `${base}/cdn-cgi/image/${size},quality=${quality},format=${format}/${path}`;
    },
  };
}

/** Photos on a host that cannot resize. Every visitor downloads the file as it is. */
export function originalImages(baseUrl: string): ImageHost {
  const base = baseUrl.replace(/\/+$/, '');
  return { url: (key) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}` };
}
