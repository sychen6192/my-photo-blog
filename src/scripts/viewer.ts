/**
 * Full-screen viewer. A large photo opens it, and it goes on through all photos that the page
 * lists. The address bar follows the photo on screen, so a shared link or a reload leads to that
 * photo's own page, and the back button closes the viewer.
 */
import type PhotoSwipe from 'photoswipe';
import PhotoSwipeLightbox from 'photoswipe/lightbox';
import 'photoswipe/style.css';
import '../styles/viewer.css';

/** Thin line icons, to match the text beside them. */
const icon = (path: string) =>
  `<svg aria-hidden="true" class="pswp__icn" viewBox="0 0 24 24" width="24" height="24"><path d="${path}"/></svg>`;
const ARROW = icon('M15 4l-8 8 8 8');
const CLOSE = icon('M5 5l14 14M19 5L5 19');
const INFO = icon('M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 10.75v5.75M12 7.5v1.4');

const EASE = 'cubic-bezier(0.2, 0, 0, 1)';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Milliseconds for a transition, and none for visitors who prefer stillness. */
const time = (ms: number) => (still ? 0 : ms);
function play(element: Element | undefined, keyframes: PropertyIndexedKeyframes) {
  if (!still) element?.animate(keyframes, { duration: 180, easing: EASE });
}

/** Whether the camera data is open. That lasts as long as the tab. */
const STORED = 'gallery-camera-data';
let dataOpen = false;
try {
  dataOpen = sessionStorage.getItem(STORED) === 'open';
} catch {
  // Without storage it lasts until the next page.
}

const wall = document.querySelector<HTMLElement>('[data-viewer]');
/** The photos it goes through, and those on the page that open it. */
const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-slide]')];
const large = [...document.querySelectorAll<HTMLAnchorElement>('[data-enlarge]')];
const onPage = (link: HTMLAnchorElement) => large.find(({ href }) => href === link.href);

const caption = (link: HTMLAnchorElement) => link.querySelector('img')?.alt ?? '';

/** The label of a photo: its caption, and a place for the camera data. */
function addLabel(parent: Element): HTMLElement {
  const label = document.createElement('div');
  label.className = 'pswp__label pswp__hide-on-close';
  label.append(document.createElement('p'), document.createElement('div'));
  parent.append(label);
  return label;
}

function write(label: HTMLElement, link: HTMLAnchorElement) {
  const [title, data] = label.children;
  title.textContent = caption(link);
  const lines: string[][] = dataOpen ? JSON.parse(link.dataset.camera ?? '[]') : [];
  data.replaceChildren(
    ...lines.map((values) => {
      const line = document.createElement('p');
      for (const value of values) {
        const item = document.createElement('span');
        item.textContent = value;
        line.append(item, ' ');
      }
      return line;
    }),
  );
}

if (wall && links.length) {
  const pageTitle = document.title;
  const text = wall.dataset;
  const mouse = matchMedia('(hover: hover)').matches;
  /** Nobody sees this label. It tells how much room the one of each photo takes. */
  const ruler = addLabel(wall);

  const lightbox = new PhotoSwipeLightbox({
    pswpModule: () => import('photoswipe'),
    bgOpacity: 1,
    loop: false,
    preload: [1, 1],
    wheelToZoom: true,
    returnFocus: false,
    imageClickAction: 'zoom',
    tapAction: (_point, { target }) => {
      const { pswp } = lightbox;
      if (target instanceof Element && target.matches('.pswp__img'))
        pswp?.element?.classList.toggle('pswp--ui-visible');
      else pswp?.close();
    },
    showHideAnimationType: 'fade',
    showAnimationDuration: 0, // PhotoSwipe's own starts late, so `beforeOpen` brings another
    hideAnimationDuration: time(150),
    zoomAnimationDuration: time(180),
    easing: EASE,
    zoom: false,
    arrowPrevSVG: ARROW,
    arrowNextSVG: ARROW, // PhotoSwipe mirrors this one
    closeSVG: CLOSE,
    closeTitle: text.close,
    arrowPrevTitle: text.previous,
    arrowNextTitle: text.next,
    errorMsg: text.error,
    paddingFn: ({ x, y }, _photo, index) => {
      write(ruler, links[index]);
      // On a phone held sideways the label stands beside the photo, and below it otherwise.
      if (y < 500) {
        const side = ruler.offsetWidth + 16;
        return { top: 16, right: side, bottom: 16, left: side };
      }
      // Arrows need some room, which a phone does without.
      const side = x >= 1200 ? 96 : x >= 760 || mouse ? 40 : 0;
      return {
        top: x >= 760 ? 72 : 56,
        right: side,
        bottom: ruler.offsetHeight + 16,
        left: side,
      };
    },
  });

  // The page already holds the addresses of every size, and maybe one of them on screen.
  lightbox.addFilter('domItemData', (item, element, link) => ({
    ...item,
    srcset: element.querySelector('img')?.srcset,
    msrc: onPage(link)?.querySelector('img')?.currentSrc || item.msrc,
  }));

  // Until a photo is there its average colour holds the place, as it does on the page.
  lightbox.on('slideInit', ({ slide }) => {
    const { background } = links[slide.index].style;
    slide.container.style.setProperty('--pswp-placeholder-bg', background);
  });

  lightbox.on('uiRegister', () => {
    const { pswp } = lightbox;
    if (!pswp?.element || !pswp.ui) return;
    const { element } = pswp;
    element.setAttribute('aria-modal', 'true');
    element.setAttribute('aria-label', pageTitle);
    // Chrome keeps an unseen scroll going after a swipe, and the next tap would only stop that.
    element.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });

    const label = addLabel(element);
    label.setAttribute('aria-live', 'polite');
    const show = () => write(label, links[pswp.currIndex]);
    pswp.on('change', show);

    // A photo that is zoomed in takes the whole window, so the controls leave until it is back.
    let zoomed = false;
    const makeRoom = (zoom: number) => {
      const closer = zoom > (pswp.currSlide?.zoomLevels.initial ?? zoom) * 1.01;
      if (closer !== zoomed) element.classList.toggle('pswp--ui-visible', !closer);
      zoomed = closer;
    };
    pswp.on('beforeZoomTo', ({ destZoomLevel }) => makeRoom(destZoomLevel));
    pswp.on('zoomPanUpdate', ({ slide }) => makeRoom(slide.currZoomLevel));

    if (!links.some((link) => link.dataset.camera)) return;
    let button: HTMLElement | undefined;
    const toggle = () => {
      // Asked for while the controls are away, the data comes up and brings them along.
      dataOpen = !dataOpen || !element.classList.contains('pswp--ui-visible');
      try {
        sessionStorage.setItem(STORED, dataOpen ? 'open' : 'closed');
      } catch {
        // See above.
      }
      element.classList.add('pswp--ui-visible');
      button?.setAttribute('aria-expanded', String(dataOpen));
      show();
      const top = () => pswp.currSlide?.pan.y ?? 0;
      const before = top();
      pswp.updateSize(true);
      if (zoomed) pswp.toggleZoom();
      else play(pswp.container, { translate: [`0 ${before - top()}px`, '0 0'] });
    };
    pswp.ui.registerElement({
      name: 'info',
      order: 15,
      isButton: true,
      title: `${text.cameraData} (I)`,
      ariaLabel: text.cameraData,
      html: INFO,
      onInit: (created) => {
        button = created;
        button.setAttribute('aria-expanded', String(dataOpen));
      },
      onClick: toggle,
    });
    pswp.on('keydown', ({ originalEvent: event }) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      // The place on the keyboard counts too, for when a Chinese or Japanese input method is on.
      if (event.key === 'i' || event.code === 'KeyI') toggle();
    });
  });

  const follow = (pswp: PhotoSwipe) => {
    const link = links[pswp.currIndex];
    const entry = [{ viewer: true }, '', link.href] as const;
    try {
      if (history.state?.viewer) history.replaceState(...entry);
      else history.pushState(...entry);
    } catch {
      // Safari refuses after a hundred photos in half a minute, and lets go again later.
    }
    document.title = `${caption(link)} | ${pageTitle}`;
  };

  const open = (href: string) => {
    const index = links.findIndex((link) => link.href === href);
    return index >= 0 && lightbox.loadAndOpen(index, { gallery: wall, items: links });
  };
  for (const link of large) {
    link.addEventListener('click', (event) => {
      // Wanted in another tab.
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (open(link.href)) event.preventDefault();
    });
  }

  /** Photos grow by a hair as they appear. */
  const animate = (pswp: PhotoSwipe) => {
    pswp.on('openingAnimationStart', () => {
      play(pswp.element, { opacity: [0, 1] });
      play(pswp.container, { scale: [0.985, 1] });
    });

    // Keys and arrows fade the next photo in, while a swipe has already brought it along.
    const goTo = pswp.goTo.bind(pswp);
    let last = 0;
    pswp.goTo = (index) => {
      const before = pswp.currIndex;
      goTo(index);
      if (pswp.currIndex === before) return;
      // Without this, photos would flicker as long as a key is held down.
      const calm = performance.now() - last > 180;
      if (calm) play(pswp.container, { opacity: [0, 1], scale: [0.985, 1] });
      last = performance.now();
    };
  };

  lightbox.on('beforeOpen', () => {
    const { pswp } = lightbox;
    if (!pswp) return;
    // Closing scrolls to the photo that was on screen; the browser must not undo that.
    history.scrollRestoration = 'manual';
    animate(pswp);
    pswp.on('change', () => follow(pswp));
    pswp.on('close', () => {
      const link = links[pswp.currIndex];
      const photo = onPage(link);
      photo?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      document.title = pageTitle;
      if (!history.state?.viewer) return;
      if (!photo) {
        // The page of one photo, and the visitor went on to another. Its page is next.
        wall.style.visibility = 'hidden';
        window.addEventListener('popstate', () => location.assign(link.href), { once: true });
      }
      history.back();
    });
    pswp.on('destroy', () => {
      const photo = onPage(links[pswp.currIndex]) ?? large[0];
      photo?.focus({ preventScroll: true });
      history.scrollRestoration = 'auto';
    });
  });

  // After a reload a photo has its own page, and the browser takes that for the page before too.
  const page = location.pathname;
  if (history.state?.viewer) history.replaceState(null, '');
  window.addEventListener('popstate', () => {
    const { pswp } = lightbox;
    if (history.state?.viewer) {
      if (pswp) pswp.goTo(links.findIndex((link) => link.href === location.href));
      else open(location.href);
    } else if (location.pathname === page) pswp?.close();
    else location.reload();
  });
  window.addEventListener('pageshow', () => {
    wall.style.visibility = '';
  });

  lightbox.init();
}
