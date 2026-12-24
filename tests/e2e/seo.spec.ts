import { expect, test } from '@playwright/test';

// Runs in the `seo` Playwright project: a production build WITHOUT PUBLIC_INCLUDE_DRAFTS,
// i.e. exactly what ships (see playwright.config.ts).

const pages = ['/en/', '/es/'];
const SITE = 'https://dcardona.dev';

for (const path of pages) {
  test(`${path} has an og:image that serves a PNG`, async ({ page, request }) => {
    await page.goto(path);
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(new URL(og ?? '').origin).toBe(SITE);
    // The tag holds the production URL; fetch the same path from the local preview.
    const res = await request.get(new URL(og ?? '').pathname);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('image/png');
  });
}

test('canonical is on the production domain and matches the page', async ({ page }) => {
  await page.goto('/es/');
  const canonical = await page.locator('link[rel=canonical]').getAttribute('href');
  expect(canonical).toBe(`${SITE}/es/`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `${SITE}/es/`);
});

test('open graph and twitter meta are present', async ({ page }) => {
  await page.goto('/es/');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /.+/);
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /.+/);
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'es_ES');
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    'content',
    'summary_large_image',
  );
});

for (const path of ['/en/', '/es/']) {
  test(`${path} has Person JSON-LD`, async ({ page }) => {
    await page.goto(path);
    const raw = await page.locator('script[type="application/ld+json"]').first().textContent();
    const data = JSON.parse(raw ?? '');
    expect(data['@type']).toBe('Person');
    expect(data.name).toBeTruthy();
    expect(data.url).toMatch(/^https?:\/\//);
  });
}

test('there is no sitemap and no og:image but the homes', async ({ request }) => {
  for (const path of ['/sitemap-index.xml', '/og/en/about.png'])
    expect((await request.get(path)).status()).toBe(404);
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).not.toContain('Sitemap:');
});

test('draft case study is not built', async ({ request }) => {
  const res = await request.get('/en/projects/test-fixture/');
  expect(res.status()).toBe(404);
});
