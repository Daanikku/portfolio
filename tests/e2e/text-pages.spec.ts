import { expect, type Page, test } from '@playwright/test';

// The about, projects and project URLs hold only the text the windows load (TextLayout.astro).
// Whoever can see the universe goes straight to that window; the rest read the text.

const noWebgl = (page: Page) =>
  page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
      return a[0] === 'webgl2' ? null : Reflect.apply(real, this, a);
    } as typeof real;
  });
/** Every address the page goes through, in order. */
const visits = (page: Page) => {
  const seen: string[] = [];
  page.on('framenavigated', (f) => {
    const { pathname, hash } = new URL(f.url());
    seen.push(pathname + hash);
  });
  return seen;
};
const THERE_AND_BACK = ['/en/projects/heim/', '/en/#projects/heim', '/en/projects/heim/'];
const breakScene = (page: Page) => page.route(/\/scene[^/]*\.js/, (r) => r.abort());

for (const [from, to] of [
  ['/en/about/', '/en/#about'],
  ['/en/about/#experience', '/en/#experience'],
  ['/en/about/#stack', '/en/#stack'],
  ['/en/projects/', '/en/#projects'],
  ['/en/projects/?tool=llms', '/en/#stack/llms'],
  ['/es/projects/heim/', '/es/#projects/heim'],
  // neither a tool nor an anchor of the page: its own window
  ['/en/projects/?tool=constructor', '/en/#projects'],
  ['/en/about/#toString', '/en/#about'],
] as const) {
  test(`${from} opens its window`, async ({ page, baseURL }) => {
    await page.goto(from);
    await expect(page.locator('dialog[data-reader]')).toBeVisible({ timeout: 15_000 });
    expect(page.url()).toBe(`${baseURL}${to}`);
  });
}

test('the text page leaves no entry in the history', async ({ page }) => {
  const entries = async (url: string) => {
    await page.goto('/fr/');
    const before = await page.evaluate(() => history.length);
    await page.goto(url);
    await expect(page.locator('dialog[data-reader]')).toBeVisible({ timeout: 15_000 });
    return (await page.evaluate(() => history.length)) - before;
  };
  const straight = await entries('/en/#projects');
  expect(await entries('/en/projects/')).toBe(straight);
});

test.describe('without WebGL', () => {
  test('the URL is the text alone', async ({ page }) => {
    await noWebgl(page);
    await page.goto('/en/about/');
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('header.bar, [data-dock], footer.site')).toHaveCount(0);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
    expect(new URL(page.url()).pathname).toBe('/en/about/');
  });

  test("a shared window's address goes to its text", async ({ page }) => {
    await noWebgl(page);
    await page.goto('/en/#projects/heim');
    await expect(page).toHaveURL(/\/en\/projects\/heim\/$/);
    await expect(page.locator('main h1')).toBeVisible();
  });
});

test('a scene that fails to load sends the visitor back to the text, once', async ({ page }) => {
  await breakScene(page);
  const seen = visits(page);
  await page.goto('/en/projects/heim/');
  await expect.poll(() => seen).toEqual(THERE_AND_BACK);
  await expect(page.locator('main h1')).toBeVisible();
  await page.waitForTimeout(1000);
  expect(seen).toEqual(THERE_AND_BACK);
});

test('with storage blocked a failed scene still leaves every text within reach', async ({
  page,
}) => {
  await breakScene(page);
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await page.goto('/en/#projects/heim');
  await expect(page.locator('html.no-gl')).toBeAttached({ timeout: 10_000 });
  await page.locator('nav#systems a.lbl', { hasText: 'Projects' }).click();
  await expect(page).toHaveURL(/\/en\/projects\/$/);
  await page.locator('.index a[href="/en/projects/heim/"]').click();
  await expect(page.locator('main h1')).toHaveText(/heim/i);
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(/\/en\/projects\/heim\/$/);
});

test.describe("when the home's own script does not load", () => {
  test.beforeEach(({ page }) => page.route(/\/Constellation[^/]*\.js/, (r) => r.abort()));

  test('a text URL comes back to its text', async ({ page }) => {
    const seen = visits(page);
    await page.goto('/en/projects/heim/');
    await expect.poll(() => seen).toEqual(THERE_AND_BACK);
    await expect(page.locator('main h1')).toBeVisible();
  });

  test('the home is its list of links', async ({ page }) => {
    await page.goto('/es/');
    await expect(page.locator('nav#systems a.lbl').first()).toBeVisible();
    await page.locator('header nav a').first().click();
    await expect(page).toHaveURL(/\/es\/projects\/$/);
    await expect(page.locator('main h1')).toBeVisible();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a project is its text and a way home', async ({ page }) => {
    await page.goto('/es/projects/heim/');
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('.prose')).toBeVisible();
    await expect(page.locator('a[href="/es/"]')).toBeVisible();
  });
});
