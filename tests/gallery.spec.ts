import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

const ALBUM = '/albums/ridge-lines/';
const FIRST = `${ALBUM}01-first-light/`;
const SECOND = `${ALBUM}02-valley-fog/`;
const PAGES = ['/', '/grid/', '/albums/', ALBUM, FIRST, '/about/', '/no-such-page'];

const viewer = (page: Page) => page.locator('.pswp');
const label = (page: Page) => viewer(page).locator('.pswp__label');
const controls = (page: Page) => page.locator('.pswp--ui-visible');
const cameraData = (page: Page) => viewer(page).getByRole('button', { name: 'Camera data' });
/** The photos that open the viewer: all of them on the home page, one on a photo's own page. */
const large = (page: Page) => page.locator('[data-enlarge]');
const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const path = (page: Page) => new URL(page.url()).pathname;
const overflow = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });

/** Where the photos stand on the page, and how far each is from its own shape (1 is exact). */
const boxes = (photos: Locator) =>
  photos.evaluateAll(async (images) => {
    const found = [];
    for (const image of images as HTMLImageElement[]) {
      image.loading = 'eager';
      // Right after the window changed its size, the browser may turn to another file.
      await image.decode().catch(() => image.decode());
      // Its own shape is that of the file. The image on the page rounds it to whole points.
      const file = new Image();
      file.src = image.currentSrc;
      await file.decode();
      const { left, right, top, bottom, width, height } = image.getBoundingClientRect();
      const stretch = width / height / (file.naturalWidth / file.naturalHeight);
      found.push({ alt: image.alt, left, right, top, bottom, height, stretch });
    }
    return found;
  });

/** The words and icons of the viewer that stand on the photo, or closer to it than 16px. */
const tooClose = (page: Page) =>
  viewer(page).evaluate((root) => {
    const photo = root.querySelector('[aria-hidden="false"] .pswp__img')!.getBoundingClientRect();
    const parts = root.querySelectorAll('.pswp__counter, .pswp__label p, button path');
    const text = document.createRange();
    return (
      [...parts]
        .filter((part) => part.checkVisibility({ visibilityProperty: true }))
        // On a phone the arrows are there for screen readers alone.
        .filter((part) => getComputedStyle(part.closest('button') ?? part).clipPath === 'none')
        .filter((part) => {
          text.selectNodeContents(part);
          const box = (part.matches('path') ? part : text).getBoundingClientRect();
          const across = Math.max(photo.left - box.right, box.left - photo.right);
          const down = Math.max(photo.top - box.bottom, box.top - photo.bottom);
          return Math.max(across, down) < 15.5;
        })
        .map((part) => part.textContent || part.closest('button')!.title)
    );
  });

/** Links and buttons that a finger would miss, 21px off their middle. */
const tooSmall = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[href]:not(.skip, .prose a), button')]
      .filter((control) => control.checkVisibility({ visibilityProperty: true }))
      .filter((control) => {
        control.scrollIntoView({ block: 'center' });
        const { left, top, width, height } = control.getBoundingClientRect();
        const [x, y] = [left + width / 2, top + height / 2];
        return [
          [x - 21, y],
          [x + 21, y],
          [x, y - 21],
          [x, y + 21],
        ].some(([x, y]) => !control.contains(document.elementFromPoint(x, y)));
      })
      .map((control) => control.textContent!.trim() || control.ariaLabel),
  );

/** Everything on the page that would take its time, when visitors asked for stillness. */
const moving = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .filter((element) => {
        const { transitionDuration, animationName, animationDuration } = getComputedStyle(element);
        const lasts = (times: string) => times.split(', ').some((time) => parseFloat(time) > 0);
        return lasts(transitionDuration) || (animationName !== 'none' && lasts(animationDuration));
      })
      .map((element) => element.className || element.tagName),
  );

type Point = [x: number, y: number];

/** Moves a finger across the screen, which Playwright has no call for. */
async function swipe(page: Page, from: Point, to: Point) {
  const session = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: Point[]) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y]) => ({ x, y })),
    });
  await touch('touchStart', from);
  for (let i = 1; i <= 8; i++) {
    const at = (axis: 0 | 1) => from[axis] + ((to[axis] - from[axis]) * i) / 8;
    await touch('touchMove', [at(0), at(1)]);
  }
  await touch('touchEnd');
}

test.describe('home', () => {
  test('shows every photo large, the newest album first', async ({ page }) => {
    await page.goto('/');
    await expect(heading(page)).toHaveText('Your gallery');
    const titles = page.getByRole('heading', { level: 3 });
    await expect(titles).toHaveCount(18);
    await expect(titles.nth(0)).toHaveText('First light');
    await expect(titles.nth(7)).toHaveText('Crossing');
    await expect(titles.nth(12)).toHaveText('Before the wind');
  });

  test('hangs photos whole, with the label to the right and to the left in turns', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');
    for (const album of await page.locator('main section').all()) {
      const photos = await boxes(album.locator('ol img'));
      const titles = await album
        .getByRole('heading', { level: 3 })
        .evaluateAll((all) => all.map((title) => title.getBoundingClientRect().toJSON()));
      for (const [i, photo] of photos.entries()) {
        expect(photo.stretch).toBeCloseTo(1, 2);
        if (isMobile) expect(titles[i].top).toBeGreaterThan(photo.bottom);
        else if (i % 2) expect(titles[i].right).toBeLessThan(photo.left);
        else expect(titles[i].left).toBeGreaterThan(photo.right);
        if (i) expect(photo.top).toBeGreaterThan(photos[i - 1].bottom);
      }
    }
  });

  test('leads to the page of a photo, and to its album', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('heading', { name: 'Crossing' }).getByRole('link').click();
    await expect(heading(page)).toHaveText('Crossing');
    await page.goBack();
    await page.getByRole('definition').getByRole('link', { name: 'After hours' }).first().click();
    await expect(heading(page)).toHaveText('After hours');
  });
});

for (const address of ['/', '/grid/']) {
  test(`${address} names each album where its photos begin`, async ({ page }) => {
    await page.goto(address);
    const albums = page.getByRole('heading', { level: 2 });
    await expect(albums).toHaveText(['Ridge lines', 'After hours', 'Still water']);
    await expect(page.locator('main section')).toContainText([
      /7 photos\s*2026\.11/,
      /5 photos\s*2026\.10/,
      /6 photos\s*2026\.08/,
    ]);
    const photos = await boxes(page.locator('main ol img'));
    for (const [i, first] of [0, 7, 12].entries()) {
      const { y, height } = (await albums.nth(i).boundingBox())!;
      expect(y + height).toBeLessThan(photos[first].top);
      if (first) expect(y).toBeGreaterThan(photos[first - 1].bottom);
    }
    await albums.nth(1).getByRole('link').click();
    await expect(heading(page)).toHaveText('After hours');
  });
}

test.describe('header', () => {
  const header = (page: Page) => page.locator('header', { has: page.getByRole('button') });

  test('offers three ways to look at the photos', async ({ page }) => {
    await page.goto('/');
    const current = header(page).locator('nav [aria-current]');
    await expect(current).toHaveAccessibleName('Photos');
    for (const [name, address] of [
      ['Grid', '/grid/'],
      ['Albums', '/albums/'],
      ['Photos', '/'],
    ]) {
      await header(page).getByRole('link', { name, exact: true }).click();
      await expect.poll(() => path(page)).toBe(address);
      await expect(current).toHaveAccessibleName(name);
    }
    await page.goto(FIRST);
    await expect(current).toHaveAccessibleName('Albums');
  });

  test('makes room on the way down, and is back on the way up', async ({ page }) => {
    await page.goto('/');
    const scroll = (to: number) => page.evaluate((y) => scrollTo(0, y), to);
    await scroll(1200);
    await expect(header(page)).not.toBeInViewport();
    await scroll(1000);
    await expect(header(page)).toBeInViewport({ ratio: 1 });
    await scroll(2000);
    await expect(header(page)).not.toBeInViewport();
    // Somebody with a keyboard needs to see where they are.
    await header(page).getByRole('link', { name: 'Grid' }).focus();
    await expect(header(page)).toBeInViewport({ ratio: 1 });
  });
});

test.describe('theme', () => {
  const root = (page: Page) => page.locator('html');
  const darkTheme = (page: Page) => page.getByRole('button', { name: 'Dark theme' });

  test('switches to dark and stays that way from page to page', async ({ page }) => {
    await page.goto('/');
    await expect(root(page)).toHaveAttribute('data-theme', 'light');
    await expect(darkTheme(page)).toHaveAttribute('aria-pressed', 'false');

    await darkTheme(page).click();
    await expect(root(page)).toHaveAttribute('data-theme', 'dark');
    await expect(darkTheme(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      'rgb(13, 13, 13)',
    );

    await page.goto(ALBUM);
    await expect(root(page)).toHaveAttribute('data-theme', 'dark');
    await expect(darkTheme(page)).toHaveAttribute('aria-pressed', 'true');

    // The page behind the back button was left in the dark theme.
    await darkTheme(page).click();
    await page.goBack();
    await expect(root(page)).toHaveAttribute('data-theme', 'light');
    await expect(darkTheme(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('is on before anything is painted', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('gallery-theme', 'dark');
      new MutationObserver((_changes, observer) => {
        if (!document.body) return;
        (window as any).firstTheme = document.documentElement.dataset.theme;
        observer.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/');
    expect(await page.evaluate(() => (window as any).firstTheme)).toBe('dark');
  });

  test('leaves the viewer dark on a light page', async ({ page }) => {
    await page.goto(FIRST);
    await expect(root(page)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      'rgb(255, 255, 255)',
    );
    await large(page).click();
    await expect(page.locator('.pswp__bg')).toHaveCSS('background-color', 'rgb(13, 13, 13)');
    await expect(label(page)).toHaveCSS('color', 'rgb(242, 241, 238)');
  });
});

test.describe('grid', () => {
  test('shows all photos whole, and leads to their pages', async ({ page, isMobile }) => {
    await page.goto('/grid/');
    const photos = await boxes(page.locator('main img'));
    expect(photos).toHaveLength(18);
    for (const photo of photos) expect(photo.stretch).toBeCloseTo(1, 2);
    expect(new Set(photos.map(({ left, right }) => Math.round(left + right))).size).toBe(
      isMobile ? 2 : 4,
    );
    await page.getByRole('link', { name: 'Noon haze' }).click();
    await expect(heading(page)).toHaveText('Noon haze');
  });
});

test.describe('albums', () => {
  test('lists the albums, newest first, and sums the gallery up', async ({ page }) => {
    await page.goto('/albums/');
    await expect(page.locator('main li')).toHaveText([
      /Ridge lines\s*7 photos · 2026\.11/,
      /After hours\s*5 photos · 2026\.10/,
      /Still water\s*6 photos · 2026\.08/,
    ]);
    await expect(page.locator('dd')).toHaveText([
      '18',
      'FUJIFILM X-T50',
      'XF16-55mmF2.8 R LM WR II',
      'Ridge lines',
    ]);
    for (const cover of await boxes(page.locator('main img'))) {
      expect(cover.stretch).toBeCloseTo(1, 2);
    }
    await page.getByRole('link', { name: 'After hours' }).click();
    await expect(heading(page)).toHaveText('After hours');
  });
});

test.describe('album', () => {
  test('tells where and when it was, and how many photos there are', async ({ page }) => {
    await page.goto(ALBUM);
    const header = page.locator('article header');
    await expect(header).toContainText('7 photos');
    await expect(header).toContainText('2026.11');
    await expect(header).toContainText('The long way round');
    await expect(header).toContainText('Seven ridges between one dawn and one night.');
  });

  test('hangs every photo whole and in order, in rows that fill the wall', async ({ page }) => {
    await page.goto(ALBUM);
    const wall = (await page.locator('main ol').boundingBox())!;
    const photos = await boxes(page.locator('main ol img'));
    expect(photos.map((photo) => photo.alt)).toEqual([
      'First light',
      'Fog in the valley',
      'Noon haze',
      'Weather coming',
      'Snow light',
      'Last sun',
      'After dark',
    ]);
    for (const [i, photo] of photos.entries()) {
      expect(photo.stretch).toBeCloseTo(1, 2);
      const before = photos[i - 1];
      if (!before) continue;
      if (before.top === photo.top) {
        expect(photo.height).toBeCloseTo(before.height, 0);
        expect(photo.left - before.right).toBeCloseTo(2, 0);
      } else {
        expect(photo.top - before.bottom).toBeCloseTo(2, 0);
        // The last photo of a row ends where the wall does, unless it is too tall for that.
        if (before.alt !== 'Last sun') expect(before.right).toBeCloseTo(wall.x + wall.width, 0);
      }
    }
  });

  test('keeps a large photo inside the window', async ({ page }) => {
    await page.goto(`${ALBUM}#06-last-sun`);
    await expect(page.getByRole('link', { name: 'Last sun' })).toBeInViewport({ ratio: 1 });
  });

  test('leads from a small photo to its page', async ({ page }) => {
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'Fog in the valley' }).click();
    await expect(heading(page)).toHaveText('Fog in the valley');
    expect(path(page)).toBe(SECOND);
  });
});

test.describe('viewer', () => {
  test('follows the photo in the address bar and returns to it on closing', async ({ page }) => {
    await page.goto('/');
    await large(page).nth(0).click();
    await expect(viewer(page)).toBeVisible();
    await expect.poll(() => path(page)).toBe(FIRST);

    await page.keyboard.press('ArrowRight');
    await expect.poll(() => path(page)).toBe(SECOND);
    await expect(label(page)).toHaveText('Fog in the valley');

    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe('/');
    await expect(large(page).nth(1)).toBeFocused();
    await expect(large(page).nth(1)).toBeInViewport({ ratio: 1 });
  });

  test('goes on from one album to the next on the home page', async ({ page }) => {
    await page.goto('/');
    await large(page).nth(6).click();
    await expect(label(page)).toHaveText('After dark');
    await page.keyboard.press('ArrowRight');
    await expect(label(page)).toHaveText('Crossing');
    await expect.poll(() => path(page)).toMatch(/^\/albums\/after-hours\//);
  });

  test('goes through the whole album, and closes on the page of the photo', async ({ page }) => {
    await page.goto(SECOND);
    await large(page).click();
    await expect(label(page)).toHaveText('Fog in the valley');
    await page.keyboard.press('ArrowLeft');
    await expect(label(page)).toHaveText('First light');
    await page.keyboard.press('Escape');
    await expect(heading(page)).toHaveText('First light');
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe(FIRST);

    await page.goBack();
    await expect(heading(page)).toHaveText('Fog in the valley');

    // Nothing to go to when it is the same photo.
    await large(page).click();
    await expect(controls(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe(SECOND);
    await expect(large(page)).toBeFocused();
  });

  test('leaves the way back open after a reload', async ({ page }) => {
    await page.goto('/');
    await large(page).nth(1).click();
    await expect(controls(page)).toBeVisible();
    await expect.poll(() => path(page)).toBe(SECOND);
    await page.reload();
    await expect(heading(page)).toHaveText('Fog in the valley');
    await expect(viewer(page)).toHaveCount(0);

    // The viewer closes on this page, and not on the one before.
    await large(page).click();
    await expect(controls(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe(SECOND);
    await expect(heading(page)).toHaveText('Fog in the valley');

    await page.goBack();
    await expect(heading(page)).toHaveText('Your gallery');
    expect(path(page)).toBe('/');
    await page.goForward();
    await expect(heading(page)).toHaveText('Fog in the valley');
  });

  test('closes with the back button and opens again with forward', async ({ page }) => {
    await page.goto(FIRST);
    await large(page).click();
    await expect(controls(page)).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => path(page)).toBe(SECOND);
    await page.goBack();
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe(FIRST);
    await expect(heading(page)).toHaveText('First light');

    await page.goForward();
    await expect(viewer(page)).toBeVisible();
    await expect(label(page)).toHaveText('Fog in the valley');
    expect(path(page)).toBe(SECOND);
  });

  test('tells how photos were taken, for as long as someone wants to know', async ({ page }) => {
    await page.goto(FIRST);
    await large(page).click();
    await expect(cameraData(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(label(page)).toHaveText('First light');

    await page.keyboard.press('i');
    await expect(cameraData(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(label(page).locator('p')).toHaveText([
      'First light',
      'FUJIFILM X-T50 XF16-55mmF2.8 R LM WR II',
      '53mm equiv. f/8 1/60s ISO 200 2026.11.07',
    ]);
    await page.keyboard.press('ArrowRight');
    await expect(label(page)).toContainText('83mm equiv. f/5.6 1/125s ISO 400');

    // And on other pages too.
    await page.goto(`${ALBUM}03-noon-haze/`);
    await large(page).click();
    await expect(label(page)).toContainText('35mm equiv. f/8 1/500s ISO 125');

    await cameraData(page).click();
    await expect(cameraData(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(label(page)).toHaveText('Noon haze');
  });

  test('offers no camera data when the files have none', async ({ page }) => {
    await page.goto('/albums/still-water/01-before-wind/');
    await large(page).click();
    await expect(controls(page)).toBeVisible();
    await expect(cameraData(page)).toHaveCount(0);
  });

  test('keeps the photo clear, and its controls large enough for a finger', async ({ page }) => {
    await page.goto(FIRST);
    await large(page).click();
    await expect(controls(page)).toBeVisible();
    await page.keyboard.press('i');
    await expect(label(page)).toContainText('ISO');

    for (const { size, key } of [
      { size: page.viewportSize()!, key: 'ArrowRight' },
      { size: { width: 320, height: 568 }, key: 'ArrowLeft' },
      // A phone held sideways, where the label stands beside the photo.
      { size: { width: 844, height: 390 }, key: 'ArrowRight' },
    ]) {
      await page.setViewportSize(size);
      // Four photos: wide, tall, wide and very wide.
      for (let i = 0; i < 4; i++) {
        if (i) await page.keyboard.press(key);
        await expect.poll(() => tooClose(page)).toEqual([]);
      }
      for (const control of await viewer(page).getByRole('button').all()) {
        const { width, height } = (await control.boundingBox())!;
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test('gives a photo the whole window while it is zoomed in', async ({ page, isMobile }) => {
    await page.goto(FIRST);
    await large(page).click();
    await expect(controls(page)).toBeVisible();
    const { width, height } = page.viewportSize()!;
    const zoom = async () => {
      if (!isMobile) return page.mouse.click(width / 2, height / 2);
      await page.touchscreen.tap(width / 2, height / 2);
      await page.touchscreen.tap(width / 2, height / 2);
    };
    await zoom();
    await expect(controls(page)).toHaveCount(0);
    await zoom();
    await expect(controls(page)).toBeVisible();
  });

  test('can be used with a finger', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'for touch screens');
    await page.goto('/');
    await large(page).first().tap();
    await expect(controls(page)).toBeVisible();
    const { width, height } = page.viewportSize()!;

    await swipe(page, [width * 0.9, height / 2], [width * 0.1, height / 2]);
    await expect(label(page)).toHaveText('Fog in the valley');

    // A tap on the photo leaves it alone on the screen, and another brings the controls back.
    await page.touchscreen.tap(width / 2, height / 2);
    await expect(controls(page)).toHaveCount(0);
    await page.touchscreen.tap(width / 2, height / 2);
    await expect(controls(page)).toBeVisible();

    await swipe(page, [width / 2, height * 0.3], [width / 2, height * 0.8]);
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe('/');

    // Chrome would take a tap right after a swipe for the end of a scroll.
    await large(page).nth(1).tap();
    await expect(controls(page)).toBeVisible();
    await page.touchscreen.tap(width / 2, 80);
    await expect(viewer(page)).toHaveCount(0);
  });

  test('steps through the album for screen readers too', async ({ page }) => {
    await page.goto(FIRST);
    await large(page).click();
    await expect(controls(page)).toBeVisible();
    await viewer(page).getByRole('button', { name: 'Next photo' }).dispatchEvent('click');
    await expect(label(page)).toHaveText('Fog in the valley');
  });

  test('carries on when the browser refuses another address', async ({ page }) => {
    await page.goto(FIRST);
    await large(page).click();
    await expect(controls(page)).toBeVisible();
    await page.evaluate(() => {
      history.replaceState = () => {
        throw new DOMException('More than 100 times per 30 seconds', 'SecurityError');
      };
    });
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(label(page)).toHaveText('Noon haze');
    await page.keyboard.press('Escape');
    await expect(heading(page)).toHaveText('Noon haze');
  });
});

test.describe('photo page', () => {
  test('opens from a shared link and steps through the album', async ({ page }) => {
    await page.goto(FIRST);
    await expect(heading(page)).toHaveText('First light');
    await page.keyboard.press('ArrowRight');
    await expect(heading(page)).toHaveText('Fog in the valley');
    await expect(page.getByRole('navigation', { name: 'Ridge lines' })).toContainText(
      'Photo 2 of 7',
    );
    await page.keyboard.press('ArrowLeft');
    await expect(heading(page)).toHaveText('First light');
    await page.keyboard.press('Escape');
    await expect(heading(page)).toHaveText('Ridge lines');
    await expect(page.getByRole('link', { name: 'First light' })).toBeInViewport({ ratio: 1 });
  });

  test('shows the photos that come next, and leads to them', async ({ page }) => {
    await page.goto(SECOND);
    const next = page.locator('main ol img:visible');
    await expect(next).toHaveCount(5);
    await expect(next.first()).toHaveAttribute('alt', 'Noon haze');
    await next.last().click();
    await expect(heading(page)).toHaveText('After dark');
    await expect(next).toHaveCount(0);
  });

  test('takes the keyboard through things in the order they stand in', async ({ page }) => {
    await page.goto(SECOND);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeInViewport();
    await page.keyboard.press('Enter');
    for (const name of ['Ridge lines', 'Previous photo', 'Next photo', 'Fog in the valley']) {
      await page.keyboard.press('Tab');
      await expect(page.locator(':focus')).toHaveAccessibleName(name);
    }
  });

  test('shows the whole photo on a phone held sideways or unfolded', async ({ page }) => {
    for (const address of [FIRST, SECOND]) {
      await page.goto(address);
      for (const size of [
        { width: 667, height: 375 },
        { width: 673, height: 841 },
      ]) {
        await page.setViewportSize(size);
        const [photo] = await boxes(large(page).getByRole('img'));
        expect(photo.height).toBeLessThanOrEqual(size.height);
        expect(photo.stretch).toBeCloseTo(1, 2);
      }
    }
  });

  test('tells how the photo was taken', async ({ page }) => {
    await page.goto(FIRST);
    await expect(page.locator('dt')).toHaveText(['Camera', 'Lens', 'Place', 'Exposure', 'Taken']);
    await expect(page.locator('dd')).toHaveText([
      'FUJIFILM X-T50',
      'XF16-55mmF2.8 R LM WR II',
      'The long way round',
      '53mm equiv.',
      'f/8',
      '1/60s',
      'ISO 200',
      '2026.11.07',
    ]);
  });

  test('carries what search engines and link previews need', async ({ page }) => {
    await page.goto(FIRST);
    const data = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent())!,
    );
    expect(data).toMatchObject({
      '@type': 'ImageObject',
      creditText: 'Your Name',
      license: 'https://gallery.example.com/about/#licence',
    });
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      /^https:.+\.jpe?g$/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://gallery.example.com${FIRST}`,
    );
  });

  test('has an icon for tabs and for home screens', async ({ page }) => {
    await page.goto('/');
    const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').all();
    expect(icons).toHaveLength(3);
    for (const icon of icons) {
      const file = await page.request.get((await icon.getAttribute('href'))!);
      expect(file.headers()['content-type']).toMatch(/^image\//);
    }
  });

  test('fills in the photo when someone asks to use it', async ({ page }) => {
    await page.goto(FIRST);
    await expect(page.getByRole('link', { name: 'Ask to use this photo' })).toHaveAttribute(
      'href',
      /^mailto:you@example\.com\?subject=First%20light&body=https%3A%2F%2Fgallery\.example\.com/,
    );
  });
});

for (const address of ['/', '/grid/', '/albums/', ALBUM, FIRST]) {
  test(`${address} does not move while photos load`, async ({ page }) => {
    await page.addInitScript(() => {
      (window as any).shift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as any[]) {
          if (!entry.hadRecentInput) (window as any).shift += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(address, { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => (window as any).shift)).toBeLessThan(0.02);
  });
}

test('every photo can be reached without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Dark theme' })).toBeHidden();
  await expect(large(page)).toHaveCount(18);
  await large(page).first().click();
  await expect(page).toHaveURL(new RegExp(`${FIRST}$`));
  await page.getByRole('link', { name: 'Next photo' }).click();
  await expect(heading(page)).toHaveText('Fog in the valley');
  await context.close();
});

for (const address of PAGES) {
  test(`${address} suits the narrowest and the widest screens, and any finger`, async ({
    page,
  }) => {
    for (const width of [320, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(address);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      expect(await tooSmall(page)).toEqual([]);
    }
  });
}

test('nothing moves for visitors who prefer stillness', async ({ page }) => {
  for (const address of PAGES) {
    await page.goto(address);
    expect(await moving(page)).toEqual([]);
  }
  await page.goto(FIRST);
  await large(page).click();
  await expect(controls(page)).toBeVisible();
  for (const key of ['i', 'ArrowRight', 'z', 'z']) {
    await page.keyboard.press(key);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  }
  expect(await moving(page)).toEqual([]);
});

for (const theme of ['dark', 'light']) {
  for (const address of PAGES) {
    test(`${address} is accessible and fits the screen on a ${theme} background`, async ({
      page,
    }) => {
      await page.goto(address);
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, theme);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`),
      ).toEqual([]);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  }
}

test('the viewer is accessible', async ({ page }) => {
  await page.goto(FIRST);
  await large(page).click();
  await expect(controls(page)).toBeVisible();
  await page.keyboard.press('i');
  await expect(label(page)).toContainText('ISO');
  const { violations } = await new AxeBuilder({ page }).include('.pswp').analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`),
  ).toEqual([]);
});
