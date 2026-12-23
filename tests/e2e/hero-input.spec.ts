import { expect, type Page, test } from '@playwright/test';

// The ways into the hero's universe that are not a link or a key: the wheel, a pinch, a double
// click, a click on the canvas itself and a tool pointed at elsewhere on the page.

/** Waits for the opening to bring the universe near. */
async function landed(page: Page) {
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await expect(page.locator('a.lbl').first()).toHaveCSS('opacity', '1', { timeout: 15_000 });
}
/** How far the camera stands. */
const far = (page: Page) =>
  page.locator('[data-constellation]').evaluate((el) => Number(el.dataset.r));
const boxOf = async (page: Page, selector: string) => {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} has no box`);
  return box;
};

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the wheel brings the universe near and a double click on the sky undoes it', async ({
    page,
  }) => {
    await page.goto('/en/');
    await landed(page);
    const start = await far(page);
    const { width, height } = page.viewportSize() as { width: number; height: number };
    const [x, y] = [width / 2, height * 0.68];
    await page.mouse.move(x, y);
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -100);
    await expect.poll(() => far(page)).toBeLessThan(start * 0.75);
    await expect(page.locator('[data-home-view]')).toBeVisible();
    // it stops: half as near again is as near as it gets
    for (let i = 0; i < 10; i++) await page.mouse.wheel(0, -100);
    await expect.poll(() => far(page)).toBeLessThan(start * 0.6);
    expect(await far(page)).toBeGreaterThan(start * 0.4);
    await page.mouse.dblclick(x, y);
    await expect(page.locator('[data-home-view]')).toBeHidden();
    await expect.poll(async () => Math.abs((await far(page)) - start)).toBeLessThan(2);
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '0');
  });

  test('inside a galaxy the wheel moves the camera, within limits', async ({ page }) => {
    await page.goto('/en/');
    await landed(page);
    await page.locator('a.lbl[data-c="stack"]').click({ force: true });
    await expect(page.locator('#p-stack')).toBeVisible();
    const start = await far(page);
    const sky = await boxOf(page, '.hero');
    await page.mouse.move(sky.x + 40, sky.y + sky.height * 0.7);
    // each notch is 8 %, so these are a few more than it takes to get from one end to the other
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 100);
    await expect.poll(() => far(page)).toBeGreaterThan(start * 1.6);
    expect(await far(page)).toBeLessThan(start * 1.9);
    for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -100);
    await expect.poll(() => far(page)).toBeLessThan(start * 0.65);
    expect(await far(page)).toBeGreaterThan(start * 0.45);
  });

  test('a click on a galaxy opens it, and one on a star opens its category', async ({ page }) => {
    await page.goto('/en/');
    await landed(page);
    const name = await boxOf(page, 'a.lbl[data-c="stack"]');
    const under = { x: name.x + name.width / 2, y: name.y + name.height + 8 };
    await page.mouse.move(under.x, under.y);
    await expect(page.locator('a.lbl[data-c="stack"]')).toHaveClass(/\bhot\b/);
    await expect(page.locator('canvas')).toHaveCSS('cursor', 'pointer');
    await page.mouse.click(under.x, under.y);
    await expect(page.locator('#p-stack')).toBeVisible();
    // a star is at its chip's left end and reaches a little out of it, unless the chip had to
    // step aside for another: the first one that has not
    let picked = '';
    for (const cat of await page.locator('.layer .cat').all()) {
      const chip = await cat.boundingBox();
      if (!chip) continue;
      const star = { x: chip.x - 5, y: chip.y + chip.height / 2 };
      await page.mouse.move(star.x, star.y);
      await page.waitForTimeout(150);
      const over = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.tagName,
        star,
      );
      if (over !== 'CANVAS' || !/\bhot\b/.test((await cat.getAttribute('class')) ?? '')) continue;
      picked = (await cat.getAttribute('data-cat')) ?? '';
      await page.mouse.click(star.x, star.y);
      break;
    }
    expect(picked).not.toBe('');
    await expect(page.locator('.hero')).toHaveAttribute('data-arm', picked);
  });

  test('a tool pointed at lights the projects, or its category inside the galaxy', async ({
    page,
  }) => {
    const point = (tool: string | null) =>
      page.evaluate(
        (detail) => document.dispatchEvent(new CustomEvent('tool:hover', { detail })),
        tool,
      );
    await page.goto('/en/');
    await landed(page);
    await point('python');
    await expect(page.locator('a.lbl.hot')).toHaveAttribute('data-c', 'projects');
    await point(null);
    await expect(page.locator('a.lbl.hot')).toHaveCount(0);
    await page.locator('a.lbl[data-c="stack"]').click({ force: true });
    await expect(page.locator('#p-stack')).toBeVisible();
    await point('python');
    await expect(page.locator('.layer .cat.hot')).toHaveAttribute('data-cat', 'languages');
    await point(null);
    await expect(page.locator('.layer .cat.hot')).toHaveCount(0);
  });

  test('a hidden page draws nothing', async ({ page }) => {
    const become = (state: string) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'visibilityState', { value, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, state);
    await page.goto('/en/');
    await landed(page);
    const hero = page.locator('.hero');
    await expect(hero).toHaveAttribute('data-running', 'true');
    await become('hidden');
    await expect(hero).toHaveAttribute('data-running', 'false');
    await become('visible');
    await expect(hero).toHaveAttribute('data-running', 'true');
  });
});

test.describe('on a touch screen', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });

  test('two fingers bring the universe near', async ({ page }) => {
    await page.goto('/en/');
    await landed(page);
    const start = await far(page);
    const touch = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', apart: number | null) =>
      touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          apart === null
            ? []
            : [
                { x: 195 - apart, y: 640, id: 1 },
                { x: 195 + apart, y: 640, id: 2 },
              ],
      });
    await send('touchStart', 40);
    for (let d = 45; d <= 75; d += 5) await send('touchMove', d);
    await send('touchEnd', null);
    await expect.poll(() => far(page)).toBeLessThan(start * 0.75);
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '0');
    await expect(page.locator('[data-home-view]')).toBeVisible();
  });
});
