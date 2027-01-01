/**
 * Full-screen viewer for an album. The address bar follows the photo on screen,
 * so a shared link or a reload leads to that photo's own page, and the back
 * button closes the viewer.
 */
import type PhotoSwipe from 'photoswipe';
import PhotoSwipeLightbox from 'photoswipe/lightbox';
import 'photoswipe/style.css';
import '../styles/viewer.css';

/** Thin line icons, to match the text beside them. */
const icon = (path: string) =>
  `<svg aria-hidden="true" class="pswp__icn" viewBox="0 0 32 32" width="32" height="32"><path d="${path}"/></svg>`;
const ARROW = 'M19 7l-9 9 9 9';

const album = document.querySelector<HTMLElement>('[data-viewer]');
const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-frame] > a')];

if (album && links.length) {
  const albumTitle = document.title;
  const text = album.dataset;

  const lightbox = new PhotoSwipeLightbox({
    gallery: album,
    children: '[data-frame] > a',
    pswpModule: () => import('photoswipe'),
    bgOpacity: 1,
    loop: false,
    wheelToZoom: true,
    returnFocus: false,
    showHideAnimationType: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'zoom',
    arrowPrevSVG: icon(ARROW),
    arrowNextSVG: icon(ARROW), // PhotoSwipe mirrors this one
    closeSVG: icon('M9 9l14 14M23 9L9 23'),
    zoomSVG: icon(
      'M14.5 21a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM19.2 19.2L24 24M11.5 14.5h6M14.5 11.5v6',
    ),
    closeTitle: text.close,
    zoomTitle: text.zoom,
    arrowPrevTitle: text.previous,
    arrowNextTitle: text.next,
    errorMsg: text.error,
    paddingFn: ({ x }) =>
      x >= 760
        ? { top: 60, right: 76, bottom: 104, left: 76 }
        : { top: 60, right: 0, bottom: 108, left: 0 },
  });

  // The page already holds the addresses of every size.
  lightbox.addFilter('domItemData', (item, element) => ({
    ...item,
    srcset: element.querySelector('img')?.srcset,
  }));

  lightbox.on('uiRegister', () => {
    lightbox.pswp?.element?.setAttribute('aria-modal', 'true');
    lightbox.pswp?.element?.setAttribute('aria-label', albumTitle);
    lightbox.pswp?.ui?.registerElement({
      name: 'label',
      appendTo: 'root',
      onInit: (label, pswp) => {
        const caption = document.createElement('p');
        const info = document.createElement('p');
        caption.setAttribute('aria-live', 'polite');
        label.append(caption, info);

        const strip = document.querySelector<HTMLElement>('[data-strip]')?.cloneNode(true) as
          HTMLElement | undefined;
        if (strip) {
          label.append(strip);
          strip.addEventListener('click', (event) => {
            event.preventDefault();
            const slices = [...strip.querySelectorAll('a')];
            const index = slices.indexOf(event.target as HTMLAnchorElement);
            if (index >= 0) pswp.goTo(index);
          });
        }

        pswp.on('change', () => {
          const link = links[pswp.currIndex];
          const { exif, lens } = link.dataset;
          caption.textContent = link.querySelector('img')?.alt ?? '';
          info.textContent = [exif, lens].filter(Boolean).join(', ');
          strip?.style.setProperty('--from', String(pswp.currIndex / links.length));
          strip?.style.setProperty('--to', String((pswp.currIndex + 1) / links.length));
        });
      },
    });
  });

  const follow = (pswp: PhotoSwipe) => {
    const link = links[pswp.currIndex];
    const entry = [{ viewer: true }, '', link.href] as const;
    if (history.state?.viewer) history.replaceState(...entry);
    else history.pushState(...entry);
    document.title = `${link.querySelector('img')?.alt}, ${albumTitle}`;
  };

  lightbox.on('beforeOpen', () => {
    const { pswp } = lightbox;
    if (!pswp) return;
    // Closing scrolls to the photo that was on screen; the browser must not undo that.
    history.scrollRestoration = 'manual';
    pswp.on('change', () => follow(pswp));
    pswp.on('close', () => {
      links[pswp.currIndex].scrollIntoView({ block: 'nearest', behavior: 'instant' });
      if (history.state?.viewer) history.back();
      document.title = albumTitle;
    });
    pswp.on('destroy', () => {
      links[pswp.currIndex].focus({ preventScroll: true });
      history.scrollRestoration = 'auto';
    });
  });

  window.addEventListener('popstate', () => {
    const { pswp } = lightbox;
    const index = links.findIndex((link) => link.href === location.href);
    if (!history.state?.viewer) {
      // PhotoSwipe ignores close() while it is still opening.
      if (pswp?.opener.isOpening) pswp.on('openingAnimationEnd', () => pswp.close());
      else pswp?.close();
    } else if (pswp) {
      pswp.goTo(index);
    } else if (index >= 0) {
      lightbox.loadAndOpen(index, { gallery: album });
    }
  });

  lightbox.init();
}
