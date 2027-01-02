import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

const ALBUM = '/albums/ridge-lines/';
const FIRST = `${ALBUM}01-first-light/`;
const SECOND = `${ALBUM}02-valley-fog/`;
const PAGES = ['/', ALBUM, FIRST, '/about/', '/no-such-page'];

const viewer = (page: Page) => page.locator('.pswp');
const label = (page: Page) => viewer(page).locator('.pswp__label');
const controls = (page: Page) => page.locator('.pswp--ui-visible');
const cameraData = (page: Page) => viewer(page).getByRole('button', { name: 'Camera data' });
const frame = (page: Page, id: string) => page.locator(`[id="${id}"]`);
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
      await image.decode();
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
  const opening = (page: Page) => page.locator('[data-opening]:visible');
  const album = (page: Page, title: string) =>
    page.locator('[data-album]', { has: page.getByRole('heading', { name: title }) });

  test('hangs the albums one after the other, newest first', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your gallery');
    await expect(page.locator('[data-album] h2')).toHaveText([
      'Ridge lines',
      'After hours',
      'Still water',
    ]);
    await expect(page.locator('[data-frame]')).toHaveCount(18);
  });

  test('leads to an album', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'After hours', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('After hours');
  });

  test('hangs every photo whole, close together in rows of one height', async ({ page }) => {
    await page.goto('/');
    for (const title of ['Ridge lines', 'After hours', 'Still water']) {
      const photos = await boxes(album(page, title).locator('[data-frame] img'));
      for (const [i, photo] of photos.entries()) {
        expect(photo.stretch).toBeCloseTo(1, 2);
        const before = photos[i - 1];
        if (!before) continue;
        if (before.top === photo.top) {
          expect(photo.height).toBeCloseTo(before.height, 0);
          expect(photo.left - before.right).toBeCloseTo(4, 0);
        } else {
          expect(photo.top - before.bottom).toBeCloseTo(4, 0);
        }
      }
    }
  });

  test('opens with one cover, and with another on every visit', async ({ page }) => {
    await page.goto('/');
    const seen = new Set<string>();
    for (let visit = 0; visit < 3; visit++) {
      await expect(opening(page)).toHaveCount(1);
      seen.add((await opening(page).getByRole('img').getAttribute('alt'))!);
      await page.reload();
    }
    expect(seen.size).toBe(3);

    // The back button finds the page as it was.
    const before = await opening(page).getByRole('img').getAttribute('alt');
    await page.goto(ALBUM);
    await page.goBack();
    await expect(opening(page).getByRole('img')).toHaveAttribute('alt', before!);
  });

  test('shows the large photo in the viewer, and comes back to it', async ({ page }) => {
    await page.goto('/');
    const large = opening(page).getByRole('link');
    const alt = (await large.getByRole('img').getAttribute('alt'))!;
    await large.click();
    await expect(controls(page)).toBeVisible();
    await expect(label(page)).toHaveText(alt);
    expect(path(page)).toBe(new URL((await large.getAttribute('href'))!, page.url()).pathname);

    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe('/');
    await expect(large).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('goes on from one album to the next in the viewer', async ({ page }) => {
    await page.goto('/');
    await album(page, 'Ridge lines').getByRole('link', { name: 'After dark' }).click();
    await expect(controls(page)).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => path(page)).toMatch(/^\/albums\/after-hours\//);
    const address = path(page);

    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe('/');
    const link = page.locator(`[data-frame] > a[href="${address}"]`);
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 1 });
  });

  test('names the album below the header while someone scrolls', async ({ page }) => {
    await page.goto('/');
    const header = page.locator('header', { has: page.getByRole('button') });
    const name = header.locator('[data-here]');
    await expect(name).toBeHidden();

    await album(page, 'After hours').evaluate((section) => {
      scrollBy(0, section.getBoundingClientRect().top + 80);
    });
    await expect(name).toHaveText('After hours');
    await expect(name).toHaveAttribute('href', /\/albums\/after-hours\/$/);
    await expect(header).toBeInViewport({ ratio: 1 });

    await page.evaluate(() => scrollTo(0, 0));
    await expect(name).toBeHidden();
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
    await page.goto(ALBUM);
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(20, 20, 19)');
    await page.getByRole('link', { name: 'First light' }).click();
    await expect(page.locator('.pswp__bg')).toHaveCSS('background-color', 'rgb(10, 10, 10)');
  });
});

test.describe('album', () => {
  test('hangs every photo whole and in order, in rows that fill the wall', async ({ page }) => {
    await page.goto(ALBUM);
    const wall = (await page.locator('ol', { has: page.locator('[data-frame]') }).boundingBox())!;
    const photos = await boxes(page.locator('[data-frame] img'));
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
      const after = photos[i + 1];
      if (before?.top === photo.top) {
        expect(photo.height).toBeCloseTo(before.height, 0);
        expect(photo.left).toBeGreaterThan(before.right);
        // The last of several in a row.
        if (after?.top !== photo.top) expect(photo.right).toBeCloseTo(wall.x + wall.width, 0);
      } else if (before) {
        expect(photo.top).toBeGreaterThan(before.bottom);
      }
    }
  });

  test('keeps a large photo inside the window', async ({ page }) => {
    await page.goto(ALBUM);
    await frame(page, '06-last-sun').scrollIntoViewIfNeeded();
    await expect(frame(page, '06-last-sun').getByRole('link')).toBeInViewport({ ratio: 1 });
  });

  test('leads on to the next album', async ({ page }) => {
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'Next album After hours' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('After hours');
  });
});

test.describe('viewer', () => {
  test('follows the photo in the address bar and returns to it on closing', async ({ page }) => {
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'First light' }).click();
    await expect(viewer(page)).toBeVisible();
    await expect.poll(() => path(page)).toBe(FIRST);

    await page.keyboard.press('ArrowRight');
    await expect.poll(() => path(page)).toBe(SECOND);
    await expect(label(page)).toHaveText('Fog in the valley');

    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe(ALBUM);
    await expect(frame(page, '02-valley-fog').getByRole('link')).toBeFocused();
    await expect(frame(page, '02-valley-fog')).toBeInViewport();
  });

  test('closes with the back button and opens again with forward', async ({ page }) => {
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'First light' }).click();
    await expect(viewer(page)).toBeVisible();
    await page.goBack();
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe(ALBUM);

    await page.goForward();
    await expect(viewer(page)).toBeVisible();
    expect(path(page)).toBe(FIRST);
  });

  test('tells how photos were taken, for as long as someone wants to know', async ({ page }) => {
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'First light' }).click();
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

    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await page.getByRole('link', { name: 'Noon haze' }).click();
    await expect(label(page)).toContainText('35mm equiv. f/8 1/500s ISO 125');

    await cameraData(page).click();
    await expect(cameraData(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(label(page)).toHaveText('Noon haze');
  });

  test('offers no camera data when the files have none', async ({ page }) => {
    await page.goto('/albums/still-water/');
    await page.locator('[data-frame] > a').first().click();
    await expect(controls(page)).toBeVisible();
    await expect(cameraData(page)).toHaveCount(0);
  });

  test('keeps the photo clear, and its controls large enough for a finger', async ({ page }) => {
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'First light' }).click();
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
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'First light' }).click();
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
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'First light' }).tap();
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
    expect(path(page)).toBe(ALBUM);

    // Chrome would take a tap right after a swipe for the end of a scroll.
    await page.getByRole('link', { name: 'Fog in the valley' }).tap();
    await expect(controls(page)).toBeVisible();
    await page.touchscreen.tap(width / 2, 80);
    await expect(viewer(page)).toHaveCount(0);
  });

  test('steps through the album for screen readers too', async ({ page }) => {
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'First light' }).click();
    await expect(controls(page)).toBeVisible();
    await viewer(page).getByRole('button', { name: 'Next photo' }).dispatchEvent('click');
    await expect(label(page)).toHaveText('Fog in the valley');
  });

  test('carries on when the browser refuses another address', async ({ page }) => {
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'First light' }).click();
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
    await expect(viewer(page)).toHaveCount(0);
    expect(path(page)).toBe(ALBUM);
  });
});

test.describe('photo page', () => {
  test('opens from a shared link and steps through the album', async ({ page }) => {
    await page.goto(FIRST);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('First light');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fog in the valley');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('First light');
  });

  test('takes the keyboard through things in the order they stand in', async ({ page }) => {
    await page.goto(SECOND);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeInViewport();
    await page.keyboard.press('Enter');
    for (const name of ['Previous photo', 'Next photo', 'See all of Ridge lines']) {
      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name })).toBeFocused();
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
        const [photo] = await boxes(page.locator('[data-photo] img'));
        expect(photo.height).toBeLessThanOrEqual(size.height);
        expect(photo.stretch).toBeCloseTo(1, 2);
      }
    }
  });

  test('tells how the photo was taken', async ({ page }) => {
    await page.goto(FIRST);
    await expect(page.locator('dt')).toHaveText(['Camera', 'Lens', 'Exposure', 'Taken', 'Place']);
    await expect(page.locator('dd')).toHaveText([
      'FUJIFILM X-T50',
      'XF16-55mmF2.8 R LM WR II',
      '53mm equiv. f/8 1/60s ISO 200',
      '2026.11.07',
      'The long way round',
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

  test('fills in the photo when someone asks to use it', async ({ page }) => {
    await page.goto(FIRST);
    await expect(page.getByRole('link', { name: 'Ask to use this photo' })).toHaveAttribute(
      'href',
      /^mailto:you@example\.com\?subject=First%20light&body=https%3A%2F%2Fgallery\.example\.com/,
    );
  });
});

for (const address of ['/', ALBUM]) {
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
  await expect(page.locator('[data-opening]:visible')).toHaveCount(1);
  await expect(page.locator('[data-frame] > a')).toHaveCount(18);

  await page.goto(ALBUM);
  await expect(page.getByRole('button', { name: 'Dark theme' })).toBeHidden();
  await page.getByRole('link', { name: 'First light' }).click();
  await expect(page).toHaveURL(new RegExp(`${FIRST}$`));
  await page.getByRole('link', { name: 'Next photo' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fog in the valley');
  await context.close();
});

for (const address of PAGES) {
  test(`${address} suits the narrowest and the widest screens, and any finger`, async ({
    page,
  }) => {
    await page.goto(address);
    for (const width of [320, 1920]) {
      await page.setViewportSize({ width, height: 800 });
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
  await page.goto(ALBUM);
  await page.getByRole('link', { name: 'First light' }).click();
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
  await page.goto(ALBUM);
  await page.getByRole('link', { name: 'First light' }).click();
  await expect(controls(page)).toBeVisible();
  await page.keyboard.press('i');
  await expect(label(page)).toContainText('ISO');
  const { violations } = await new AxeBuilder({ page }).include('.pswp').analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`),
  ).toEqual([]);
});
