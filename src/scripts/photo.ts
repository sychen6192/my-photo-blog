/** Keys, swipes and the copy button on a photo's own page. */
import { swipeDirection } from '../lib/gestures.ts';

function go(step: number) {
  document.querySelector<HTMLAnchorElement>(`[data-step="${step}"]`)?.click();
}

document.addEventListener('keydown', ({ key, altKey, ctrlKey, metaKey, shiftKey }) => {
  // The viewer has the same keys, for itself.
  if (altKey || ctrlKey || metaKey || shiftKey || document.querySelector('.pswp')) return;
  if (key === 'ArrowLeft') go(-1);
  else if (key === 'ArrowRight') go(1);
  else if (key === 'Escape') document.querySelector<HTMLAnchorElement>('[data-up]')?.click();
});

const photo = document.querySelector<HTMLElement>('[data-enlarge]');
let start: Touch | undefined;
photo?.addEventListener(
  'touchstart',
  (event) => {
    start = event.touches.length === 1 ? event.touches[0] : undefined;
  },
  { passive: true },
);
photo?.addEventListener('touchend', (event) => {
  const end = event.changedTouches[0];
  const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
  if (start && end && !zoomed) go(swipeDirection(start, end, window.innerWidth));
  start = undefined;
});

const copy = document.querySelector<HTMLButtonElement>('[data-copy]');
if (copy && navigator.clipboard) {
  const label = copy.textContent;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
    await navigator.clipboard.writeText(canonical ?? location.href);
    copy.textContent = copy.dataset.copy ?? label;
    setTimeout(() => {
      copy.textContent = label;
    }, 2000);
  });
}
