import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ALBUM = '/albums/ridge-lines/';
const FIRST = `${ALBUM}01-first-light/`;
const SECOND = `${ALBUM}02-valley-fog/`;

const viewer = (page: Page) => page.locator('.pswp');
const frame = (page: Page, id: string) => page.locator(`[id="${id}"]`);
const path = (page: Page) => new URL(page.url()).pathname;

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
    await page.getByRole('link', { name: /After hours/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('After hours');
  });
});

test.describe('album', () => {
  test('shows every photo in order, whole and side by side', async ({ page }) => {
    await page.goto(ALBUM);
    const photos = await page.locator('[data-frame] img').evaluateAll(async (images) => {
      const boxes = [];
      for (const image of images as HTMLImageElement[]) {
        image.loading = 'eager';
        await image.decode();
        const { left, right, top, width, height } = image.getBoundingClientRect();
        boxes.push({
          alt: image.alt,
          left,
          right,
          top,
          stretch: width / height / (image.naturalWidth / image.naturalHeight),
        });
      }
      return boxes;
    });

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
      expect(photo.stretch).toBeCloseTo(1, 1);
      const before = photos[i - 1];
      if (!before) continue;
      const sameRow = Math.abs(photo.top - before.top) < 2;
      if (sameRow) expect(photo.left).toBeGreaterThan(before.right);
      else expect(photo.top).toBeGreaterThan(before.top);
    }
  });

  test('does not move while photos load', async ({ page }) => {
    await page.addInitScript(() => {
      (window as any).shift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as any[]) {
          if (!entry.hadRecentInput) (window as any).shift += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(ALBUM, { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => (window as any).shift)).toBeLessThan(0.02);
  });

  test('marks the photos on screen in the strip', async ({ page }) => {
    await page.goto(ALBUM);
    const strip = page.locator('.bar [data-strip]');
    const lit = (side: string) =>
      strip.evaluate(
        (element, name) => Number((element as HTMLElement).style.getPropertyValue(name)),
        side,
      );
    await expect.poll(() => lit('--from')).toBe(0);
    await frame(page, '07-after-dark').scrollIntoViewIfNeeded();
    await expect.poll(() => lit('--from')).toBeGreaterThan(0.5);
    await expect.poll(() => lit('--to')).toBe(1);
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

  test('jumps to a photo picked in the strip', async ({ page }) => {
    await page.goto(ALBUM);
    await page.getByRole('link', { name: 'First light' }).click();
    await page.locator('.pswp__label [data-strip] a').nth(4).click();
    await expect.poll(() => path(page)).toBe(`${ALBUM}05-snow-light/`);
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

test('every photo can be reached without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(ALBUM);
  await page.getByRole('link', { name: 'First light' }).click();
  await expect(page).toHaveURL(new RegExp(`${FIRST}$`));
  await page.getByRole('link', { name: 'Next photo' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fog in the valley');
  await context.close();
});

test('the wall keeps its colour from page to page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to a light wall' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-wall', 'light');
  await page.goto(ALBUM);
  await expect(page.locator('html')).toHaveAttribute('data-wall', 'light');
  await expect(page.getByRole('button', { name: 'Switch to a dark wall' })).toBeVisible();
});

for (const wall of ['dark', 'light']) {
  for (const address of ['/', ALBUM, FIRST, '/about/', '/no-such-page']) {
    test(`${address} is accessible and fits the screen on a ${wall} wall`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('wall', value), wall);
      await page.goto(address);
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
