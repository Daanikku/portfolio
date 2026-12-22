import { expect, test } from '@playwright/test';

// Runs against a preview built with PUBLIC_INCLUDE_DRAFTS=true (see playwright.config.ts),
// so the sample (draft) entries render.

// The about, projects and project URLs open their window when they can (text-pages.spec.ts).
// This flag, which a failed scene leaves, keeps them on their text; the home does not read it.
test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem('no-gl', '1')));

test('/ redirects to /en/', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/en\/$/);
});

for (const locale of ['en', 'es'] as const) {
  test(`/${locale}/ has an h1, the five constellation links and the ${locale} CV link`, async ({
    page,
  }) => {
    const response = await page.goto(`/${locale}/`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('nav#systems a.lbl')).toHaveCount(5);
    await expect(page.locator(`a[href="/cv/cv-${locale}.pdf"]`).first()).toBeAttached();
    expect(await page.locator('html').getAttribute('lang')).toBe(locale);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('home content is visible and the canvas is hidden', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('canvas')).toBeHidden();
    const labels = page.locator('nav#systems a.lbl');
    await expect(labels).toHaveCount(5);
    for (const label of await labels.all()) await expect(label).toBeVisible();
    await labels.filter({ hasText: 'Projects' }).click();
    await expect(page).toHaveURL(/\/en\/projects\/$/);
  });

  test('header nav links work', async ({ page }) => {
    await page.goto('/en/');
    await page.locator('header nav a', { hasText: 'about' }).click();
    await expect(page).toHaveURL(/\/en\/about\/$/);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('the header goes to the experience in the about page', async ({ page }) => {
    await page.goto('/en/');
    await page.locator('header nav a', { hasText: 'experience' }).click();
    await expect(page).toHaveURL(/\/en\/about\/#experience$/);
    await expect(page.locator('section#experience')).toBeInViewport();
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('every step is shown complete right after load', async ({ page }) => {
    await page.goto('/fr/');
    const steps = page.locator('[data-step]');
    expect(await steps.count()).toBeGreaterThan(0);
    for (const step of await steps.all()) await expect(step).toBeVisible();
    const typed = await page
      .locator('[data-type]')
      .evaluateAll((els) => els.map((el) => [el.textContent, el.getAttribute('data-text')]));
    expect(typed.length).toBeGreaterThan(0);
    for (const [text, full] of typed) expect(text).toBe(full);
  });

  for (const path of ['/fr/', '/en/projects/crispness-model/']) {
    test(`every banner row on ${path} is visible right after load`, async ({ page }) => {
      await page.goto(path);
      const rows = page.locator('.bn .r');
      expect(await rows.count()).toBeGreaterThan(0);
      const hidden = await rows.evaluateAll(
        (els) => els.filter((el) => getComputedStyle(el).visibility === 'hidden').length,
      );
      expect(hidden).toBe(0);
    });
  }
});

test('a banner in a session prints once it is in view', async ({ page }) => {
  await page.goto('/fr/');
  await page.locator('footer.site').scrollIntoViewIfNeeded();
  await expect(page.locator('footer.site .bn .r').last()).toBeVisible({ timeout: 10_000 });
});

test('an EN-only project renders under /es/ with the untranslated notice', async ({ page }) => {
  const response = await page.goto('/es/projects/test-fixture/');
  expect(response?.status()).toBe(200);
  await expect(page.getByText('Esta página aún no está traducida.')).toBeVisible();
});

test('the language switch points at the same page in the other locale', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('header a[hreflang="es"]')).toHaveAttribute('href', '/es/');
});

test('the case study has the evidence sections', async ({ page }) => {
  await page.goto('/en/projects/crispness-model/');
  for (const name of ['Models', 'Results']) {
    const h = page.getByRole('heading', { name, exact: true });
    await h.scrollIntoViewIfNeeded();
    await expect(h).toBeVisible({ timeout: 10_000 });
  }
});

for (const path of ['/fr/', '/en/nope', '/en/writing/']) {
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
    '/en/projects/crispness-model/',
    '/es/projects/crispness-model/',
    // long title + wide code block (draft fixture), and its ES fallback
    '/en/projects/test-fixture/',
    '/es/projects/test-fixture/',
  ]) {
    test(`${path} has no horizontal overflow at 375px`, async ({ page }) => {
      await page.goto(path);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(375);
    });
  }

  test('wide code blocks scroll inside themselves', async ({ page }) => {
    await page.goto('/en/projects/test-fixture/');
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

test('the site is dark only: no theme toggle, no stored theme', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  await page.goto('/en/');
  await expect(page.locator('[data-theme-toggle]')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    'rgb(7, 8, 11)',
  );
});

// ---------- experience by kind ----------
for (const [path, names] of [
  ['/en/about/', ['work experience', 'education', 'certifications']],
  ['/es/about/', ['experiencia laboral', 'formación académica', 'certificaciones']],
] as const) {
  test(`${path} groups the experience by kind`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('section#experience')).toBeAttached();
    await expect(page.locator('h3.kind-h')).toHaveText([...names]);
    await expect(page.locator('h3.kind-h + .roles')).toHaveCount(3);
    await expect(page.locator('h3.kind-h + .roles').last().locator('details')).toHaveCount(3);
  });
}

// ---------- ascii banner headlines ----------
for (const path of [
  '/en/',
  '/es/',
  '/es/about/',
  '/en/projects/test-fixture/',
  '/es/projects/crispness-model/',
  '/fr/',
]) {
  test(`${path} has no horizontal overflow at 375px`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
  });
}

test('banner headings expose plain text names', async ({ page }) => {
  await page.goto('/en/projects/crispness-model/');
  // MDX smartypants turns ' into ’
  for (const name of ['Results', 'Summary', 'What I’d change']) {
    const h = page.getByRole('heading', { name, exact: true });
    await h.scrollIntoViewIfNeeded();
    await expect(h).toBeVisible({ timeout: 10_000 });
  }
  await expect(page.locator('.banner .bn').first()).toHaveAttribute('aria-hidden', 'true');
});

test('archivo is gone', async ({ page }) => {
  await page.goto('/en/');
  expect(await page.locator('link[href*="archivo"]').count()).toBe(0);
});

test('the block characters come from the self-hosted JetBrains Mono', async ({ page }) => {
  await page.goto('/fr/');
  await page.evaluate(() => document.fonts.ready);
  const faces = await page.evaluate(() =>
    [...document.fonts]
      .filter((f) => f.family.replace(/"/g, '') === 'JetBrains Mono' && f.status === 'loaded')
      .map((f) => f.unicodeRange),
  );
  expect(faces.some((r) => /U\+2580-259F/i.test(r))).toBe(true);
});

// The home has no card: the role sits under the name and the dock is centred below them. From
// 1320px wide the dock floats, and steps left to clear the 440px panel of an open section.
for (const [width, height] of [
  [1440, 900],
  [1320, 760],
  [1024, 768],
  [390, 844],
] as const) {
  test(`the role is under the name and the dock centred at ${width}×${height}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await page.goto('/es/');
    await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
    await expect(page.locator('.tasks')).toHaveCount(0);
    const role = page.locator('.core-role');
    await expect(role).toHaveText('ingeniero de sistemas');
    const box = (sel: string) =>
      page.locator(sel).evaluate((el) => el.getBoundingClientRect().toJSON());
    const [name, under, dock] = await Promise.all(
      ['.core-name', '.core-role', '[data-dock] form'].map(box),
    );
    expect(under.top).toBeGreaterThanOrEqual(name.bottom);
    expect(Math.abs(dock.left + dock.width / 2 - width / 2)).toBeLessThanOrEqual(1);
    expect(dock.width).toBeLessThanOrEqual(720);
    if (width < 1320) return;
    await page.locator('a.lbl[data-c="projects"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#p-projects')).toBeVisible();
    await expect
      .poll(async () => (await box('#p-projects')).left - (await box('[data-dock] form')).right)
      .toBeGreaterThanOrEqual(16);
  });
}

test('the name sits at the horizontal centre of the home', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await expect
    .poll(
      () =>
        page.locator('[data-core]').evaluate((el) => {
          const r = el.getBoundingClientRect();
          return Math.abs(r.left + r.width / 2 - window.innerWidth / 2);
        }),
      { timeout: 8000 },
    )
    .toBeLessThanOrEqual(1440 * 0.02);
});

test('banner lines leave room for descenders before the next line', async ({ page }) => {
  // the footer's banner has two lines
  await page.goto('/fr/');
  const [first, second] = await page
    .evaluate(() =>
      [...document.querySelectorAll('footer.site .bw')].map((w) => w.getBoundingClientRect()),
    )
    .then((r) => [r.find((b) => b.top === Math.min(...r.map((x) => x.top))), r.at(-1)]);
  const lineHeight = await page.evaluate(() =>
    Number.parseFloat(
      getComputedStyle(document.querySelector('footer.site .r') as Element).lineHeight,
    ),
  );
  // boxes snap to Chromium's 1/64px layout unit, so a fractional row height can land a hair short
  expect((second?.top ?? 0) - (first?.bottom ?? 0)).toBeGreaterThanOrEqual(lineHeight - 1 / 64);
});

for (const key of ['crispness-model', 'agent-harness', 'snake-pixelart', 'heim', 'portfolio']) {
  test(`${key}'s figures fit a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/es/projects/${key}/`);
    await expect(page.locator('.fig').first()).toBeVisible();
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(over).toBeLessThanOrEqual(0);
  });
}

test.describe('figure switches without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('choosing a model shows its curve and its errors', async ({ page }) => {
    await page.goto('/en/projects/crispness-model/');
    const fig = page.locator('.fig', { has: page.getByRole('radio', { name: 'tree' }) });
    await expect(fig.locator('.fit-read:visible')).toContainText('1.07 dB');
    await fig.getByRole('radio', { name: 'tree' }).check();
    await expect(fig.locator('.fit-read:visible')).toHaveCount(1);
    await expect(fig.locator('.fit-read:visible')).toContainText('1.40 dB');
  });
});
