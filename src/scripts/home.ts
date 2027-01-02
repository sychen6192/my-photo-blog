/** The header of the home page: clear over the first photo, and then named after the album below. */
const header = document.querySelector<HTMLElement>('[data-clear]');
const here = document.querySelector<HTMLAnchorElement>('[data-here]');
const albums = [...document.querySelectorAll<HTMLAnchorElement>('[data-album] h2 a')];

if (header && here) {
  const update = () => {
    const edge = header.offsetHeight;
    header.toggleAttribute('data-clear', scrollY < edge / 2);
    // The last album whose own title has gone under the header.
    const album = albums.findLast((title) => title.getBoundingClientRect().bottom <= edge);
    here.hidden = !album;
    if (!album || album.href === here.href) return;
    here.href = album.href;
    here.textContent = album.textContent;
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}
