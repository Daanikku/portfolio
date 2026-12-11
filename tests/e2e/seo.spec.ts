import { expect, test } from '@playwright/test';

// Runs in the `seo` Playwright project: a production build WITHOUT PUBLIC_INCLUDE_DRAFTS,
// i.e. exactly what ships (see playwright.config.ts).

const pages = ['/en/', '/es/', '/en/about/', '/es/projects/'];

for (const path of pages) {
  test(`${path} has an og:image that serves a PNG`, async ({ page, request }) => {
    await page.goto(path);
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toMatch(/^https?:\/\//);
    // The tag holds the production URL; fetch the same path from the local preview.
    const res = await request.get(new URL(og ?? '').pathname);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('image/png');
  });
}

test('canonical is absolute and matches the page', async ({ page }) => {
  await page.goto('/es/about/');
  const canonical = await page.locator('link[rel=canonical]').getAttribute('href');
  expect(canonical).toMatch(/^https?:\/\/[^/]+\/es\/about\/$/);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical ?? '');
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

for (const path of ['/en/', '/es/about/']) {
  test(`${path} has Person JSON-LD`, async ({ page }) => {
    await page.goto(path);
    const raw = await page.locator('script[type="application/ld+json"]').first().textContent();
    const data = JSON.parse(raw ?? '');
    expect(data['@type']).toBe('Person');
    expect(data.name).toBeTruthy();
    expect(data.url).toMatch(/^https?:\/\//);
  });
}

test('projects index has no Person JSON-LD', async ({ page }) => {
  await page.goto('/en/projects/');
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
});

test('sitemap lists public pages only', async ({ request }) => {
  const res = await request.get('/sitemap-0.xml');
  expect(res.status()).toBe(200);
  const xml = await res.text();
  expect(xml).toContain('/es/</loc>');
  expect(xml).toContain('/en/about/</loc>');
  expect(xml).toContain('hreflang="es"');
  expect(xml).toContain('/en/projects/crispness-model/</loc>');
  expect(xml).toContain('/es/projects/crispness-model/</loc>');
  expect(xml).not.toContain('test-fixture');
  expect(xml).not.toContain('/og/');
  expect(xml).not.toMatch(/<loc>https?:\/\/[^/]+\/<\/loc>/); // the root redirect
});

test('robots.txt references the sitemap', async ({ request }) => {
  const res = await request.get('/robots.txt');
  expect(res.status()).toBe(200);
  expect(await res.text()).toMatch(/Sitemap: https?:\/\/[^/]+\/sitemap-index\.xml/);
});

test('draft case study is not built', async ({ request }) => {
  const res = await request.get('/en/projects/test-fixture/');
  expect(res.status()).toBe(404);
});
