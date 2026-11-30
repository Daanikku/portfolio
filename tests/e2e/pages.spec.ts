import { expect, test } from '@playwright/test';

// Runs against a preview built with PUBLIC_INCLUDE_DRAFTS=true (see playwright.config.ts),
// so the sample (draft) entries render.

test('/ redirects to /en/', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/en\/$/);
});

for (const locale of ['en', 'es'] as const) {
  test(`/${locale}/ has an h1, project rows and the ${locale} CV link`, async ({ page }) => {
    const response = await page.goto(`/${locale}/`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.locator('.index li').count()).toBeGreaterThanOrEqual(1);
    await expect(page.locator(`a[href="/cv/cv-${locale}.pdf"]`).first()).toBeAttached();
    expect(await page.locator('html').getAttribute('lang')).toBe(locale);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('home content is visible and the canvas is hidden', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('h1')).toBeVisible();
    const prompts = page.locator('.user');
    expect(await prompts.count()).toBeGreaterThanOrEqual(3);
    for (const prompt of await prompts.all()) await expect(prompt).toBeVisible();
    for (const row of await page.locator('.index li').all()) await expect(row).toBeVisible();
    await expect(page.locator('canvas')).toBeHidden();
  });

  test('header nav links work', async ({ page }) => {
    await page.goto('/en/');
    await page.locator('header nav a', { hasText: 'about' }).click();
    await expect(page).toHaveURL(/\/en\/about\/$/);
    await expect(page.locator('h1')).toBeVisible();
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('every step is shown complete right after load', async ({ page }) => {
    await page.goto('/en/');
    const steps = page.locator('[data-step]');
    expect(await steps.count()).toBeGreaterThan(0);
    for (const step of await steps.all()) await expect(step).toBeVisible();
    const typed = await page
      .locator('[data-type]')
      .evaluateAll((els) => els.map((el) => [el.textContent, el.getAttribute('data-text')]));
    expect(typed.length).toBeGreaterThan(0);
    for (const [text, full] of typed) expect(text).toBe(full);
  });
});

test('an EN-only project renders under /es/ with the untranslated notice', async ({ page }) => {
  const response = await page.goto('/es/projects/agent-sample/');
  expect(response?.status()).toBe(200);
  await expect(page.getByText('Esta página aún no está traducida.')).toBeVisible();
});

test('the language switch points at the same page in the other locale', async ({ page }) => {
  await page.goto('/en/projects/agent-sample/');
  await expect(page.locator('header a[hreflang="es"]')).toHaveAttribute(
    'href',
    '/es/projects/agent-sample/',
  );
});

test('the case study has the evidence sections', async ({ page }) => {
  await page.goto('/en/projects/rag-evals/');
  await expect(page.getByRole('heading', { name: 'Evals', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Trade-offs', exact: true })).toBeVisible();
});

for (const path of ['/fr/', '/en/nope']) {
  test(`${path} shows the 404 page with links to both homes`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.locator('main a[href="/en/"]')).toBeVisible();
    await expect(page.locator('main a[href="/es/"]')).toBeVisible();
  });
}

test.describe('mobile', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  for (const path of [
    '/en/',
    '/en/projects/rag-evals/',
    '/es/projects/rag-evals/',
    // long title + wide code block, and its ES fallback
    '/en/projects/agent-sample/',
    '/es/projects/agent-sample/',
  ]) {
    test(`${path} has no horizontal overflow at 375px`, async ({ page }) => {
      await page.goto(path);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(375);
    });
  }

  test('wide code blocks scroll inside themselves', async ({ page }) => {
    await page.goto('/en/projects/agent-sample/');
    const pre = page.locator('.prose pre').first();
    const [scroll, client, overflow] = await pre.evaluate((el) => [
      el.scrollWidth,
      el.clientWidth,
      getComputedStyle(el).overflowX,
    ]);
    expect(scroll).toBeGreaterThan(client as number);
    expect(overflow).toBe('auto');
  });
});

test('the theme toggle switches data-theme and survives a reload', async ({ page }) => {
  await page.goto('/en/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.locator('[data-theme-toggle]').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test.describe('seo in the drafts build', () => {
  test('sitemap still excludes draft entries', async ({ request }) => {
    const xml = await (await request.get('/sitemap-0.xml')).text();
    expect(xml).toContain('/en/</loc>');
    expect(xml).not.toContain('rag-evals');
    expect(xml).not.toContain('agent-sample');
  });

  test('an untranslated page points its canonical at the original', async ({ page }) => {
    await page.goto('/es/projects/agent-sample/');
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      /^https?:\/\/[^/]+\/en\/projects\/agent-sample\/$/,
    );
  });

  test('a case study has its own og:image', async ({ page, request }) => {
    await page.goto('/en/projects/rag-evals/');
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    const path = new URL(og ?? '').pathname;
    expect(path).toBe('/og/en/projects/rag-evals.png');
    const res = await request.get(path);
    expect(res.headers()['content-type']).toContain('image/png');
  });
});
