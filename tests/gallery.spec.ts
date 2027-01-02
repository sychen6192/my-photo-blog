import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

const ALBUM = '/albums/ridge-lines/';
const FIRST = `${ALBUM}01-first-light/`;
const SECOND = `${ALBUM}02-valley-fog/`;

const viewer = (page: Page) => page.locator('.pswp');
const frame = (page: Page, id: string) => page.locator(`[id="${id}"]`);
const path = (page: Page) => new URL(page.url()).pathname;

/** Where the photos stand on the page, and how far each is from its own shape (1 is exact). */
const boxes = (photos: Locator) =>
  photos.evaluateAll(async (images) => {
    const found = [];
    for (const image of images as HTMLImageElement[]) {
      image.loading = 'eager';
      await image.decode();
      const { left, right, top, bottom, width, height } = image.getBoundingClientRect();
      const stretch = width / height / (image.naturalWidth / image.naturalHeight);
      found.push({ alt: image.alt, left, right, top, bottom, height, stretch });
    }
    return found;
  });

test.describe('home', () => {
  test('lists the albums, newest first', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('article h2')).toHaveText([
      'Ridge lines',
      'After hours',
      'Still water',
    ]);
  });

  test('leads to an album', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'After hours', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('After hours');
  });

  test('hangs whole covers in pairs, or one under the other on a phone', async ({ page }) => {
    await page.goto('/');
    const [first, second, third] = await boxes(page.locator('article img'));
    for (const cover of [first, second, third]) expect(cover.stretch).toBeCloseTo(1, 2);

    if (page.viewportSize()!.width >= 760) {
      expect(second.bottom).toBeCloseTo(first.bottom, 0);
      expect(second.height / first.height).toBeCloseTo(5 / 7, 2);
      expect(second.left).toBeGreaterThan(first.right);
      // Left over, so it hangs on the side of the large cover in its row.
      expect(third.top).toBeGreaterThan(first.bottom);
      expect(third.right).toBeCloseTo(second.right, 0);
    } else {
      expect(second.top).toBeGreaterThan(first.bottom);
      expect(third.top).toBeGreaterThan(second.bottom);
      expect([second.left, third.left]).toEqual([first.left, first.left]);
    }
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
    await expect(page.locator('.pswp__label')).toContainText('Fog in the valley');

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
  await page.goto(ALBUM);
  await expect(page.getByRole('button', { name: 'Dark theme' })).toBeHidden();
  await page.getByRole('link', { name: 'First light' }).click();
  await expect(page).toHaveURL(new RegExp(`${FIRST}$`));
  await page.getByRole('link', { name: 'Next photo' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fog in the valley');
  await context.close();
});

for (const theme of ['dark', 'light']) {
  for (const address of ['/', ALBUM, FIRST, '/about/', '/no-such-page']) {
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
      const overflow = await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return scrollWidth - clientWidth;
      });
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}

test('the viewer is accessible', async ({ page }) => {
  await page.goto(ALBUM);
  await page.getByRole('link', { name: 'First light' }).click();
  await expect(page.locator('.pswp--ui-visible')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('.pswp').analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`),
  ).toEqual([]);
});
