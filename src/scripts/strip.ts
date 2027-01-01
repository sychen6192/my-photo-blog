/** Lights up the slices of the photos that are on screen. */
const strip = document.querySelector<HTMLElement>('[data-strip]');
const photos = [...document.querySelectorAll<HTMLElement>('[data-frame]')];

if (strip && photos.length) {
  const visible = new Set<number>();
  const update = () => {
    if (!visible.size) return;
    strip.style.setProperty('--from', String(Math.min(...visible) / photos.length));
    strip.style.setProperty('--to', String((Math.max(...visible) + 1) / photos.length));
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const index = Number((target as HTMLElement).dataset.frame);
        if (isIntersecting) visible.add(index);
        else visible.delete(index);
      }
      update();
    },
    // A photo counts once a third of it shows.
    { threshold: 0.34 },
  );
  photos.forEach((photo) => observer.observe(photo));
}

export {};
