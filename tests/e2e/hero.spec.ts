import { expect, type Locator, type Page, test } from '@playwright/test';

// The home hero: a universe of galaxies around the name (docs/mockups/i-universe.html).

const HREFS = {
  about: '/en/about/',
  experience: '/en/about/#experience',
  projects: '/en/projects/',
  stack: '/en/about/#stack',
  contact: 'mailto:cardonamu.daniel@proton.me',
};

/**
 * Clicks a galaxy's label once it rests. During the opening zoom the labels slide clear of the
 * name, so on a slow machine one can leave the spot between Playwright's measuring it and its
 * click. The slow turn never stops (hence `force`), but it moves a label under 30px a second,
 * while the opening moves it hundreds. Measured in time, not in frames: a machine without a GPU
 * draws few of them.
 */
async function pickGalaxy(page: Page, id: string) {
  const label = page.locator(`a.lbl[data-c="${id}"]`);
  await expect
    .poll(
      () =>
        label.evaluate(async (el) => {
          const at = () => ({
            t: performance.now(),
            y: el.getBoundingClientRect().y,
          });
          const before = at();
          for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
          const after = at();
          const speed = Math.abs(after.y - before.y) / ((after.t - before.t) / 1000);
          return Number(getComputedStyle(el).opacity) > 0.99 && speed < 30;
        }),
      { timeout: 15_000 },
    )
    .toBe(true);
  await label.click({ force: true });
}

test('five galaxy labels link to their real pages', async ({ page }) => {
  await page.goto('/en/');
  const labels = page.locator('nav#systems a.lbl');
  await expect(labels).toHaveCount(5);
  for (const [id, href] of Object.entries(HREFS)) {
    await expect(page.locator(`a.lbl[data-c="${id}"]`)).toHaveAttribute('href', href);
  }
});

test('the orchestrator run completes on load', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('[data-constellation]')).toHaveAttribute('data-state', 'done', {
    timeout: 8000,
  });
  await expect(page.locator('a.lbl[data-done]')).toHaveCount(5);
});

test('a label warps into its galaxy and opens its panel; Esc returns focus to the label', async ({
  page,
}) => {
  await page.goto('/en/');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await pickGalaxy(page, 'projects');
  const panel = page.locator('#p-projects');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.getAttribute('data-c'))).toBe(
    'projects',
  );
});

const ready = (page: Page) =>
  expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });

/** Where the galaxies' names are, by section. */
const namesAt = (page: Page) =>
  page.locator('a.lbl').evaluateAll((els) =>
    els.map((el) => {
      const b = el.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    }),
  );
/** How far the name that moved the most is from where it was. */
const moved = (a: { x: number; y: number }[], b: { x: number; y: number }[]) =>
  Math.max(...a.map((p, i) => Math.hypot(p.x - (b[i]?.x ?? 0), p.y - (b[i]?.y ?? 0))));
/** Waits for the opening to bring the universe near. */
async function landed(page: Page) {
  await ready(page);
  await expect
    .poll(
      () =>
        page
          .locator('a.lbl')
          .first()
          .evaluate((el) => getComputedStyle(el).opacity),
      {
        timeout: 15_000,
      },
    )
    .toBe('1');
  await page.waitForTimeout(1500);
}
/** Drags on an empty part of the sky, under the name. */
async function drag(page: Page, dx: number, dy: number) {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const [x, y] = [width / 2, height * 0.68];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.waitForTimeout(150);
  await page.mouse.up();
}

test('agents finish without floating text; a galaxy pointed at shows what it holds round it', async ({
  page,
}) => {
  await page.goto('/en/');
  await expect(page.locator('[data-constellation]')).toHaveAttribute('data-state', 'done', {
    timeout: 8000,
  });
  await expect(page.locator('.res, .tok, [data-readout]')).toHaveCount(0);
  await expect(page.locator('a.lbl[data-done]')).toHaveCount(5);
  await landed(page);
  for (const id of Object.keys(HREFS)) {
    const n = await page.locator(`a.lbl[data-c="${id}"] + .lbl-x .sat`).count();
    expect(n, id).toBeGreaterThanOrEqual(3);
    expect(n, id).toBeLessThanOrEqual(5);
  }
  const sats = page.locator('a.lbl[data-c="stack"] + .lbl-x .sat');
  await expect(sats.first()).toHaveCSS('opacity', '0');
  await page.locator('a.lbl[data-c="stack"]').hover({ force: true });
  for (const sat of await sats.all()) await expect(sat).toHaveCSS('opacity', '1');
  await expect(sats.filter({ hasText: 'languages' }).locator('i')).toHaveAttribute(
    'style',
    /python/,
  );
  // round the galaxy, not in a row: some over its name and some under it
  const name = await page.locator('a.lbl[data-c="stack"]').boundingBox();
  const ys = await sats
    .locator('i')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
  expect(Math.min(...ys)).toBeLessThan(name?.y ?? 0);
  expect(Math.max(...ys)).toBeGreaterThan((name?.y ?? 0) + (name?.height ?? 0) / 2);
  // and they go once the pointer leaves
  await page.mouse.move(2, 2);
  await expect(sats.first()).toHaveCSS('opacity', '0');
});

test('what surrounds a galaxy stays inside a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/en/');
  await landed(page);
  for (const id of Object.keys(HREFS)) {
    await page.locator(`a.lbl[data-c="${id}"]`).hover({ force: true });
    const sats = page.locator(`a.lbl[data-c="${id}"] + .lbl-x .sat`);
    await expect(sats.last()).toHaveCSS('opacity', '1');
    for (const box of await sats
      .locator('i')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))) {
      expect(box.left, id).toBeGreaterThanOrEqual(0);
      expect(box.right, id).toBeLessThanOrEqual(375);
    }
  }
});

test('the home turns on its own, holds still while a galaxy is pointed at, and turns with a drag', async ({
  page,
}) => {
  await page.goto('/en/');
  await landed(page);
  const start = await namesAt(page);
  await page.waitForTimeout(1500);
  expect(moved(start, await namesAt(page))).toBeGreaterThan(3);
  await page.locator('a.lbl[data-c="projects"]').hover({ force: true });
  await page.waitForTimeout(2000);
  const held = await namesAt(page);
  await page.waitForTimeout(1000);
  expect(moved(held, await namesAt(page))).toBeLessThan(3);
  await drag(page, 260, 0);
  expect(moved(held, await namesAt(page))).toBeGreaterThan(80);
  await expect(page.locator('.hero')).toHaveAttribute('data-lv', '0');
});

test('a drag that starts on a name turns the home instead of opening its section', async ({
  page,
}) => {
  await page.goto('/en/');
  await landed(page);
  const box = await page.locator('a.lbl[data-c="projects"]').boundingBox();
  const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
  const before = await namesAt(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 160, y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(800);
  expect(moved(before, await namesAt(page))).toBeGreaterThan(60);
  await expect(page.locator('.hero')).toHaveAttribute('data-lv', '0');
  await expect(page).toHaveURL(/\/en\/$/);
});

test('a button and Esc bring the opening view back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/');
  await landed(page);
  const start = await namesAt(page);
  // reduced motion: it does not turn on its own
  await page.waitForTimeout(800);
  expect(moved(start, await namesAt(page))).toBeLessThan(1);
  const back = page.locator('[data-home-view]');
  await expect(back).toBeHidden();
  await drag(page, 200, 60);
  await expect(back).toBeVisible();
  await back.click();
  await expect(back).toBeHidden();
  await expect.poll(async () => moved(start, await namesAt(page))).toBeLessThan(2);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(back).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(back).toBeHidden();
  await expect.poll(async () => moved(start, await namesAt(page))).toBeLessThan(2);
});

test('the arrows typed in the dock do not turn the home', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/');
  await landed(page);
  const start = await namesAt(page);
  await page.locator('.dock input').focus();
  await page.keyboard.type('ab');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
  expect(moved(start, await namesAt(page))).toBeLessThan(1);
});

test('a galaxy closed after a turn returns to the view it was opened from, with nothing round it', async ({
  page,
}) => {
  await page.goto('/en/');
  await landed(page);
  await drag(page, 300, 0);
  await page.waitForTimeout(800);
  const from = await namesAt(page);
  await page.locator('a.lbl[data-c="stack"]').click({ force: true });
  await expect(page.locator('#p-stack')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.hero')).toHaveAttribute('data-lv', '0');
  await page.mouse.move(2, 2);
  await expect(page.locator('a.lbl').first()).toHaveCSS('opacity', '1');
  // the camera settles for a moment after the jump
  await expect.poll(async () => moved(from, await namesAt(page))).toBeLessThan(40);
  await expect(page.locator('a.lbl[data-c="about"] + .lbl-x .sat').first()).toHaveCSS(
    'opacity',
    '0',
  );
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('a tap opens the galaxy', async ({ page }) => {
    await page.goto('/en/');
    await landed(page);
    const box = await page.locator('a.lbl[data-c="contact"]').boundingBox();
    await page.touchscreen.tap(
      (box?.x ?? 0) + (box?.width ?? 0) / 2,
      (box?.y ?? 0) + (box?.height ?? 0) / 2,
    );
    await expect(page.locator('#p-contact')).toBeVisible();
  });
});

test('a system inside a galaxy opens what orbits it; Esc climbs back level by level', async ({
  page,
}) => {
  // the longest trip, four jumps and back: without a GPU it takes most of the usual 30 s
  test.setTimeout(60_000);
  await page.goto('/en/');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await pickGalaxy(page, 'stack');
  await expect(page.locator('#p-stack')).toBeVisible();
  await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
  // a crowded galaxy shows its categories first; a category unfolds its systems in place
  await expect(page.locator('.layer .cat')).toHaveCount(5);
  const sys = page.locator('.layer .sys[data-sys="llms"]');
  await expect(sys).toBeAttached();
  await expect(sys).toBeHidden();
  await page.locator('.layer .cat[data-cat="artificial intelligence"]').click({ force: true });
  await expect(page.locator('.hero')).toHaveAttribute('data-arm', 'artificial intelligence');
  await expect(page.locator('#p-stack [data-arm="artificial intelligence"]')).toHaveClass(/\bon\b/);
  await expect(sys).toBeVisible();
  await expect(sys).toBeFocused();
  await sys.click({ force: true });
  // the system opens straight into the reader window: it has no panel of its own
  const reader = page.locator('dialog[data-reader]');
  await expect(reader).toBeVisible();
  await expect(reader.locator('.rsys h2')).toHaveText('llms');
  await expect(reader.locator('.rsys a.go')).toHaveText('View all skills →');
  await expect(reader.locator('.rows li').first()).toContainText('agent-harness');
  await expect(page).toHaveURL(/#stack\/llms$/);
  // its head is a porthole onto the system, which keeps running behind it
  const port = reader.locator('[data-reader-port]');
  await expect(port).toBeVisible();
  await expect(port.locator('[data-port-title]')).toHaveText('llms');
  // the logo is a small mark by the kicker, and a planet's name shows while its row is pointed at
  await expect(port.locator('[data-port-logo] .ic')).toBeVisible();
  const planet = page.locator('.layer .planet', { hasText: 'mcp' });
  await expect(planet).toHaveCSS('opacity', '0');
  // its rows move while it unfolds: `hover` would scroll after them, and that closes the porthole
  await expect(reader).not.toHaveClass(/\bunfolding\b/);
  await reader.locator('.rows a', { hasText: 'mcp' }).hover();
  await expect(planet).toHaveClass(/\bon\b/);
  await expect(planet).toHaveCSS('opacity', '1');
  await page.mouse.move(2, 2);
  await expect(planet).not.toHaveClass(/\bon\b/);
  // it opened from the screen's centre, where the system landed, and rode up to its place
  const ride = await reader.evaluate((d) => Number.parseFloat(d.style.getPropertyValue('--d')));
  expect(ride).toBeGreaterThan(0);
  await expect(reader.locator('[data-reader-shade]')).toBeVisible();
  await expect(page.locator('.hero')).toHaveAttribute('data-running', 'true');
  await page.keyboard.press('Escape');
  await expect(reader).toBeHidden();
  await expect(page).toHaveURL(/\/en\/$/);
  // leaving the window climbs straight to the galaxy, on the category it was picked from
  await expect(page.locator('#p-stack')).toBeVisible();
  await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
  await expect(sys).toBeFocused();
  await expect(page.locator('.hero')).toHaveAttribute('data-arm', 'artificial intelligence');
  await page.keyboard.press('Escape');
  await expect(page.locator('.hero')).toHaveAttribute('data-arm', '');
  await expect(sys).toBeHidden();
  await expect(page.locator('.layer .cat[data-cat="artificial intelligence"]')).toBeFocused();
  await expect(page.locator('#p-stack')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#p-stack')).toBeHidden();
  await expect(page.locator('.hero')).toHaveAttribute('data-lv', '0');
});

test('the projects galaxy reaches every published project', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await pickGalaxy(page, 'projects');
  await expect(page.locator('#p-projects')).toBeVisible();
  for (const key of ['crispness-model', 'agent-harness', 'snake-pixelart', 'heim', 'portfolio'])
    await expect(page.locator(`.layer .sys[data-sys="${key}"]`)).toBeAttached();
});

test('a crowded galaxy shows an arm of one system without its category', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await pickGalaxy(page, 'projects');
  await expect(page.locator('#p-projects')).toBeVisible();
  // only crispness-model holds two systems (the project and its metric)
  await expect(page.locator('.layer .cat')).toHaveCount(1);
  await expect(page.locator('.layer .cat[data-cat="crispness-model"]')).toBeVisible();
  const loose = page.locator('.layer .sys[data-sys="agent-harness"]');
  await expect(loose).toBeVisible();
  // a category open: the systems on their own step aside, and come back once it closes
  await page.locator('.layer .cat[data-cat="crispness-model"]').click({ force: true });
  await expect(page.locator('.hero')).toHaveAttribute('data-arm', 'crispness-model');
  await expect(loose).toBeHidden();
  // the category has unfolded once its first system takes focus
  await expect(page.locator('.layer .sys[data-sys="crispness-model"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.hero')).toHaveAttribute('data-arm', '');
  await expect(loose).toBeVisible();
  await loose.click({ force: true });
  await expect(page.locator('dialog[data-reader]')).toBeVisible();
  await expect(page).toHaveURL(/#projects\/agent-harness$/);
});

test('a galaxy of six systems or fewer shows them without categories', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await pickGalaxy(page, 'about');
  await expect(page.locator('#p-about')).toBeVisible();
  await expect(page.locator('.layer .cat')).toHaveCount(0);
  await expect(page.locator('.layer .sys').first()).toBeVisible();
});

test('About diagrams fit the English mobile reader', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/#about');
  const profile = page.locator('dialog .about-summary');
  // the section's window is its three summaries, whose names lead to each topic
  await expect(profile.locator('.sum p:visible')).toHaveCount(3);
  await expect(profile.locator('[data-topic]:visible')).toHaveCount(0);
  for (const topic of ['my profile', 'my approach', 'career goals']) {
    await profile.getByRole('link', { name: topic }).click();
    await expect(profile.locator('[aria-current]')).toHaveText(topic);
    const diagram = profile.locator('.fig:visible');
    await diagram.scrollIntoViewIfNeeded();
    await expect(diagram).toBeInViewport();
    expect(
      await diagram.evaluate((fig) => {
        const bounds = fig.getBoundingClientRect();
        // narrow figures trade the drawing for tracks: only what is shown has to fit
        return [...fig.querySelectorAll('text, b, span')].every((label) => {
          const box = label.getBoundingClientRect();
          if (!box.width) return true;
          return box.left >= bounds.left && box.right <= bounds.right;
        });
      }),
    ).toBe(true);
  }
});

test('About systems show one topic and link to the others', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/es/');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await pickGalaxy(page, 'about');
  const topics = page.locator('.layer .sys');
  await expect(topics).toHaveCount(3);
  await topics.filter({ hasText: 'mi enfoque' }).click();
  const profile = page.locator('dialog .about-summary');
  const shown = profile.locator('[data-topic]:visible');
  await expect(shown).toHaveCount(1);
  await expect(profile.locator('[aria-current]')).toHaveText('mi enfoque');
  await expect(shown.locator('svg')).toHaveCount(1);
  await profile.getByText('mi perfil', { exact: true }).click();
  await expect(shown).toHaveCount(1);
  await expect(shown).toHaveAttribute('data-topic', 'mi perfil');
  await expect(profile.locator('[download]')).toHaveAttribute('href', '/cv/cv-es.pdf');
  await profile.locator('a[href="#projects/agent-harness"]').click();
  await expect(page).toHaveURL(/#projects\/agent-harness$/);
});

test('the About columns fly from one system to the next', async ({ page }) => {
  test.slow();
  await page.goto('/en/#about');
  const reader = page.locator('dialog[data-reader]');
  const hero = page.locator('.hero');
  const cols = reader.locator('.about-cols');
  await expect(cols).toBeVisible({ timeout: 10000 });
  await expect(reader).not.toHaveClass(/\bunfolding\b/);
  // where the head ends and the columns start, the same in every state
  const line = async () => [
    (await cols.boundingBox())?.y,
    (await reader.locator('[data-reader-port]').boundingBox())?.height,
  ];
  const at = await line();
  const wide = (await cols.boundingBox())?.height ?? 0;
  // the window folds, the camera travels and the window opens where it lands: what each flight
  // showed on its way, seen from inside the page so that a slow machine misses none of it
  await page.evaluate(() => {
    const seen = { trips: 0, passed: new Set<string>() };
    Object.assign(window, { seen });
    document.querySelector('dialog[data-reader]')?.addEventListener('close', () => seen.trips++);
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('.layer .passed'))
        seen.passed.add(el.textContent ?? '');
    }).observe(document.querySelector('[data-layer]') as Element, { childList: true });
  });
  const seen = () =>
    page.evaluate(() => {
      const { seen } = window as unknown as { seen: { trips: number; passed: Set<string> } };
      return { trips: seen.trips, passed: [...seen.passed].sort() };
    });
  let trips = 0;
  for (const topic of ['my profile', 'career goals']) {
    await cols.getByRole('link', { name: topic }).click();
    await expect(page).toHaveURL(new RegExp(`#about/${encodeURIComponent(topic)}$`));
    await expect.poll(async () => (await seen()).trips, { timeout: 15000 }).toBe(++trips);
    await expect(reader).toBeVisible({ timeout: 15000 });
    await expect(reader).not.toHaveClass(/\bunfolding\b/);
    await expect(reader.locator('[data-port-title]')).toHaveText(topic);
    await expect(hero).toHaveAttribute('data-lv', '2');
    await expect(reader.locator('[data-topic]:visible')).toHaveAttribute('data-topic', topic);
    await expect.poll(async () => (await cols.boundingBox())?.height).toBeLessThan(wide / 2);
    expect(await line()).toEqual(at);
    // the galaxy's names do not stay behind on the system's head
    await expect(reader.locator('[data-port-arms]')).toHaveCSS('opacity', '0');
  }
  expect((await seen()).passed).toEqual(['career goals', 'my approach', 'my profile']);
  await expect(page.locator('.layer .passed')).toHaveCount(0);
  // the open topic's own column leads back to the three
  await cols.locator('[aria-current]').click();
  await expect(page).toHaveURL(/#about$/);
  await expect.poll(async () => (await seen()).trips, { timeout: 15000 }).toBe(++trips);
  await expect(reader).toBeVisible({ timeout: 15000 });
  await expect(reader).not.toHaveClass(/\bunfolding\b/);
  await expect(hero).toHaveAttribute('data-lv', '1');
  await expect(reader.locator('[data-port-title]')).toHaveText('About');
  await expect(reader.locator('.sum p:visible')).toHaveCount(3);
  await expect.poll(async () => (await cols.boundingBox())?.height).toBe(wide);
  expect(await line()).toEqual(at);
  // and the window still leaves the visitor in the galaxy
  await reader.locator('[data-reader-back]').click();
  await expect(reader).toBeHidden();
  await expect(page.locator('#p-about')).toBeVisible();
});

test('Back during a flight between About systems ends in the galaxy, without a window', async ({
  page,
}) => {
  test.slow();
  await page.goto('/en/');
  await pickGalaxy(page, 'about');
  await page.locator('#p-about a.go').click();
  const reader = page.locator('dialog[data-reader]');
  const cols = reader.locator('.about-cols');
  await expect(cols).toBeVisible({ timeout: 10000 });
  await expect(reader).not.toHaveClass(/\bunfolding\b/);
  await cols.getByRole('link', { name: 'my approach' }).click();
  await expect(page).toHaveURL(/#about\/my%20approach$/);
  await page.goBack();
  await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1', { timeout: 15000 });
  await expect(page.locator('#p-about')).toBeVisible({ timeout: 15000 });
  await expect(reader).toBeHidden();
  await expect(page).toHaveURL(/\/en\/$/);
});

test('on a phone a flight between About systems shows its names whole and no panel', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/es/#about/mi%20enfoque');
  const reader = page.locator('dialog[data-reader]');
  const cols = reader.locator('.about-cols');
  await expect(cols).toBeVisible({ timeout: 10000 });
  await expect(reader).not.toHaveClass(/\bunfolding\b/);
  // measured on every frame of the flight, from inside the page
  await page.evaluate(() => {
    const seen = { names: 0, cut: 0, panel: 0 };
    Object.assign(window, { seen });
    const panel = document.querySelector('#p-about') as HTMLElement;
    const look = () => {
      for (const el of document.querySelectorAll<HTMLElement>('.layer .passed')) {
        if (Number(el.style.opacity) < 0.05) continue;
        const { left, right } = el.getBoundingClientRect();
        seen.names++;
        if (left < 0 || right > innerWidth) seen.cut++;
      }
      if (!panel.hidden && panel.getBoundingClientRect().top < innerHeight - 1) seen.panel++;
      requestAnimationFrame(look);
    };
    look();
  });
  for (const topic of ['objetivos profesionales', 'mi perfil']) {
    await cols.getByRole('link', { name: topic }).click();
    await expect(reader.locator('[data-port-title]')).toHaveText(topic, { timeout: 15000 });
    await expect(reader).toBeVisible({ timeout: 15000 });
    await expect(reader).not.toHaveClass(/\bunfolding\b/);
  }
  const seen = await page.evaluate(
    () => (window as unknown as { seen: Record<'names' | 'cut' | 'panel', number> }).seen,
  );
  expect(seen.names).toBeGreaterThan(0);
  expect(seen).toMatchObject({ cut: 0, panel: 0 });
});

test('with reduced motion the About columns change the text and the window stays', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/#about');
  const reader = page.locator('dialog[data-reader]');
  const cols = reader.locator('.about-cols');
  await expect(cols).toBeVisible({ timeout: 10000 });
  await reader.evaluate((d) => {
    d.addEventListener('close', () => {
      d.dataset.closed = 'true';
    });
  });
  const link = cols.getByRole('link', { name: 'my approach' });
  await link.click();
  await expect(reader.locator('[data-port-title]')).toHaveText('my approach');
  await expect(reader.locator('[data-topic]:visible')).toHaveAttribute('data-topic', 'my approach');
  await expect(link).toBeFocused();
  await link.click();
  await expect(reader.locator('[data-port-title]')).toHaveText('About');
  await expect(reader).not.toHaveAttribute('data-closed');
});

test('the experience galaxy always shows its categories, also one of a single system', async ({
  page,
}) => {
  await page.goto('/es/');
  const hero = page.locator('.hero');
  await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await pickGalaxy(page, 'experience');
  const panel = page.locator('#p-experience');
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-arm] h3')).toHaveText([
    'experiencia laboral',
    'formación académica',
    'certificaciones',
  ]);
  await expect(page.locator('.layer .cat')).toHaveText([
    'experiencia laboral1',
    'formación académica1',
    'certificaciones3',
  ]);
  const cat = page.locator('.layer .cat[data-cat="certificaciones"]');
  await expect(cat).toBeVisible();
  await cat.click({ force: true });
  await expect(hero).toHaveAttribute('data-arm', 'certificaciones');
  await expect(panel.locator('[data-arm="certificaciones"]')).toHaveClass(/\bon\b/);
  await expect(page.locator('.layer .sys[data-sys^="Google AI Essentials"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(hero).toHaveAttribute('data-arm', '');
  await expect(cat).toBeFocused();
});

test('the skill categories fit a phone: none cut off, none over another or the name', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/es/');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await pickGalaxy(page, 'stack');
  await expect(page.locator('#p-stack')).toBeVisible();
  await expect(page.locator('#p-stack')).toHaveCSS('transform', 'none');
  await expect(page.locator('.layer .cat:visible')).toHaveCount(5);
  // the galaxy turns: look at it more than once
  for (let turn = 0; turn < 4; turn++) {
    await page.waitForTimeout(500);
    const wrong = await page.locator('.layer .cat').evaluateAll((els) => {
      const boxes = els.map((el) => el.getBoundingClientRect());
      const cut = boxes.filter((b) => b.left < 0 || b.right > innerWidth).length;
      const over = boxes.filter((a, i) =>
        boxes
          .slice(i + 1)
          .some(
            (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
          ),
      ).length;
      // the name's letters, without its padding
      const n = (document.querySelector('.layer .gcore') as Element).getBoundingClientRect();
      const name = boxes.filter(
        (b) =>
          b.left < n.right - 28 &&
          b.right > n.left + 28 &&
          b.top < n.bottom - 18 &&
          b.bottom > n.top + 18,
      ).length;
      const short = els.filter((el) => {
        const nm = el.querySelector('.nm');
        return nm && nm.scrollWidth > nm.clientWidth;
      }).length;
      return { cut, over, name, short };
    });
    expect(wrong).toEqual({ cut: 0, over: 0, name: 0, short: 0 });
  }
});

/** The experience galaxy, its panel open; `extra` and `jobs` add certificates and jobs the real
 * data does not have. */
async function openExperience(
  page: import('@playwright/test').Page,
  path: string,
  extra = 0,
  jobs = 0,
) {
  await page.addInitScript(
    ([certs, work]) => {
      const parse = JSON.parse;
      JSON.parse = (...args: Parameters<typeof parse>) => {
        const v = parse(...args);
        const arms = v?.galaxies?.experience;
        if (arms) {
          for (let k = 1; k <= certs; k++)
            arms.at(-1).items.push({ label: `Extra professional certificate ${k} · Org` });
          for (let k = 1; k <= work; k++) arms[0].items.push({ label: `Extra job ${k} · Org` });
        }
        return v;
      };
    },
    [extra, jobs] as const,
  );
  await page.goto(path);
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await pickGalaxy(page, 'experience');
  // the panel opens once the warp ends: only then do the chips take clicks
  await expect(page.locator('#p-experience')).toBeVisible();
  await expect(page.locator('#p-experience')).toHaveCSS('transform', 'none');
}

/** From a system's window: Esc climbs to the galaxy with no category open and the focus on the
 * category `name`. */
async function backToCategories(page: import('@playwright/test').Page, name: string) {
  const hero = page.locator('.hero');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[data-reader]')).toBeHidden();
  await expect(hero).toHaveAttribute('data-lv', '1');
  await expect(page.locator(`.layer .cat[data-cat="${name}"]`)).toBeFocused();
  await expect(hero).toHaveAttribute('data-arm', '');
  await expect(page.locator('.layer .cat:visible')).toHaveCount(3);
  await expect(page.locator('.layer .sys:not(.cat):visible')).toHaveCount(0);
}

const JOB = 'Software Developer · Home Power Colombia';
const DEGREE = 'Ingeniería de Sistemas · Universidad Católica Luis Amigó';
for (const [name, only] of [
  ['experiencia laboral', JOB],
  ['formación académica', DEGREE],
] as const) {
  test(`a category of a single system goes straight into it: ${name}`, async ({ page }) => {
    await openExperience(page, '/es/');
    const cat = page.locator(`.layer .cat[data-cat="${name}"]`);
    // it opens a window: nothing to expand
    await expect(cat).not.toHaveAttribute('aria-expanded');
    await cat.click({ force: true });
    await expect(page.locator('dialog[data-reader]')).toBeVisible();
    await expect(page.locator('dialog [data-port-title]')).toContainText(
      only.split(' · ')[0] ?? '',
    );
    expect(new URL(page.url()).hash).toBe(`#experience/${encodeURIComponent(only)}`);
    await expect(page.locator('.hero')).toHaveAttribute('data-arm', '');
    await backToCategories(page, name);
  });
}

const LONG_ROLE = 'Ingeniería de software y agentes de IA';
/** Opens the job under a name that needs two lines: no real one is that long. */
async function openLongRole(page: import('@playwright/test').Page, path: string) {
  await page.route(`**${path}`, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll('Software Developer', LONG_ROLE);
    await route.fulfill({ response, body });
  });
  await page.goto(`${path}#experience/${encodeURIComponent(`${LONG_ROLE} · Home Power Colombia`)}`);
}

for (const [width, height] of [
  [1094, 937],
  [390, 844],
  [320, 568],
] as const) {
  test(`a long name reads whole in its window's head at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openLongRole(page, '/es/');
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 15_000 });
    const title = reader.locator('[data-port-title]');
    await expect(title).toHaveText(LONG_ROLE);
    await expect(reader.locator('[data-port-org]')).toHaveText(
      'Home Power Colombia · sep 2026 — hoy',
    );
    await expect(reader.locator('[data-port-kicker]')).toHaveText('experiencia · trabajo', {
      ignoreCase: true,
    });
    // open and closed by reading, nothing of it is cut
    const cut = () =>
      reader.locator('[data-reader-port]').evaluate((port) => {
        const box = port.getBoundingClientRect();
        return [...port.querySelectorAll('[data-port-title], [data-port-org]')].some((el) => {
          const r = el.getBoundingClientRect();
          const wide = el.scrollWidth > el.clientWidth;
          return r.height > 0 && (wide || r.top < box.top || r.bottom > box.bottom);
        });
      });
    expect(await cut()).toBe(false);
    // too short a text to scroll everywhere: the head is closed by hand
    await reader.evaluate((d) => d.style.setProperty('--k', '1'));
    await expect(reader.locator('[data-port-org]')).toHaveCSS('height', '0px');
    expect(await cut()).toBe(false);
  });
}

// Hinted letters do not scale evenly, so a name that fits at one size may not at another: these
// two are the ones that broke where their size was worked out from their width at the biggest.
/** How many lines the name takes in the window's head, and how far its top is under the head's. */
const nameIn = (reader: Locator) =>
  reader.locator('[data-port-title]').evaluate((title) => {
    const { top, height } = title.getBoundingClientRect();
    const port = (title.parentElement as HTMLElement).getBoundingClientRect();
    const line = Number.parseFloat(getComputedStyle(title).lineHeight);
    return { lines: Math.round(height / line), inside: top >= port.top };
  });

test('reading closes a long name onto one line of the head', async ({ page }) => {
  await page.setViewportSize({ width: 428, height: 480 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLongRole(page, '/en/');
  const reader = page.locator('dialog[data-reader]');
  await expect(reader).toBeVisible({ timeout: 15_000 });
  await reader.locator('[data-reader-body]').evaluate((b) => b.scrollBy(0, 400));
  await expect(reader.locator('[data-reader-port]')).toHaveCSS('height', '64px');
  expect(await nameIn(reader)).toEqual({ lines: 1, inside: true });
});

test('a name sized for one line stays on it in a narrow head', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/en/#experience/${encodeURIComponent('Google AI Essentials · Google')}`);
  const reader = page.locator('dialog[data-reader]');
  await expect(reader).toBeVisible({ timeout: 15_000 });
  expect(await nameIn(reader)).toEqual({ lines: 1, inside: true });
});

test('a name on one line stays on it while reading closes the head', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/es/#about/${encodeURIComponent('objetivos profesionales')}`);
  const reader = page.locator('dialog[data-reader]');
  await expect(reader).toBeVisible({ timeout: 15_000 });
  expect(await nameIn(reader)).toEqual({ lines: 1, inside: true });
  // most of the way: the head closes over 200px of reading
  await reader.locator('[data-reader-body]').evaluate((b) => b.scrollBy(0, 170));
  await expect(reader).toHaveCSS('--k', '0.850');
  expect(await nameIn(reader)).toEqual({ lines: 1, inside: true });
});

test('a name on two lines is never cut on its way to one', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLongRole(page, '/es/');
  const reader = page.locator('dialog[data-reader]');
  await expect(reader).toBeVisible({ timeout: 15_000 });
  expect((await nameIn(reader)).lines).toBe(2);
  // closed by hand, a step at a time: the text is too short to scroll all the way
  const cut = await reader.evaluate((d) => {
    const top = (sel: string) => (d.querySelector(sel) as HTMLElement).getBoundingClientRect().top;
    return Array.from({ length: 51 }, (_, i) => i * 2).filter((k) => {
      d.style.setProperty('--k', String(k / 100));
      return top('[data-port-title]') < top('[data-reader-port]');
    });
  });
  expect(cut).toEqual([]);
});

test("a link to a category's only system climbs back to the categories", async ({ page }) => {
  await page.goto(`/es/#experience/${encodeURIComponent(DEGREE)}`);
  await expect(page.locator('dialog[data-reader]')).toBeVisible({ timeout: 15_000 });
  await backToCategories(page, 'formación académica');
});

test('a category unfolds again once it holds two systems', async ({ page }) => {
  await openExperience(page, '/es/', 0, 1);
  await page.locator('.layer .cat[data-cat="experiencia laboral"]').click({ force: true });
  await expect(page.locator('.hero')).toHaveAttribute('data-arm', 'experiencia laboral');
  await expect(page.locator('.layer .sys:not(.cat):visible')).toHaveCount(2);
  await expect(page.locator('dialog[data-reader]')).toBeHidden();
});

test('a certificate climbs back to its open category', async ({ page }) => {
  await openExperience(page, '/es/');
  await page.locator('.layer .cat[data-cat="certificaciones"]').click({ force: true });
  const cert = page.locator('.layer .sys[data-sys^="Google AI Essentials"]');
  await expect(cert).toBeFocused();
  await cert.click({ force: true });
  await expect(page.locator('dialog[data-reader]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[data-reader]')).toBeHidden();
  await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
  await expect(page.locator('.hero')).toHaveAttribute('data-arm', 'certificaciones');
  await expect(cert).toBeFocused();
});

/** Turns the galaxy by dragging it, and lists every chip that another chip or the page covers. */
async function coveredChips(page: import('@playwright/test').Page) {
  const found: string[] = [];
  for (let turn = 0; turn < 8; turn++) {
    const bad = await page.locator('.layer .sys:visible').evaluateAll((els) => {
      const r = els.map((e) => e.getBoundingClientRect());
      return els.flatMap((e, i) => {
        const a = r[i] as DOMRect;
        const on = r.some(
          (b, j) =>
            j !== i &&
            a.left < b.right - 1 &&
            b.left < a.right - 1 &&
            a.top < b.bottom - 1 &&
            b.top < a.bottom - 1,
        );
        const out = a.left < 0 || a.right > innerWidth;
        const ends = [a.left + 12, (a.left + a.right) / 2, a.right - 12].map((x) =>
          document.elementFromPoint(x, (a.top + a.bottom) / 2),
        );
        return on || out || ends.some((h) => !e.contains(h)) ? [e.textContent ?? ''] : [];
      });
    });
    found.push(...bad.map((b) => `turn ${turn}: ${b}`));
    const from = await page.evaluate(() => {
      for (let y = 90; y < innerHeight; y += 12)
        for (let x = 10; x < 120; x += 12)
          if (document.elementFromPoint(x, y)?.id === 'gl') return { x, y };
      return null;
    });
    if (!from) throw new Error('no free point of the galaxy to drag');
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 150, from.y, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(900);
  }
  return found;
}

for (const [width, height] of [
  [390, 844],
  [375, 667],
] as const) {
  test(`every experience chip can be tapped at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    await openExperience(page, '/es/');
    await page.waitForTimeout(600);
    expect(await coveredChips(page)).toEqual([]);
    await page.locator('.layer .cat[data-cat="certificaciones"]').click({ force: true });
    await expect(page.locator('.layer .sys:not(.cat):visible')).toHaveCount(3);
    await page.waitForTimeout(900);
    expect(await coveredChips(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.locator('.layer .cat:visible')).toHaveCount(3);
  });
}

for (const [width, height] of [
  [1280, 720],
  [390, 844],
] as const) {
  test(`eight certificates never cover each other at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    await openExperience(page, '/en/', 5);
    const cat = page.locator('.layer .cat[data-cat="certifications"]');
    await expect(cat).toHaveText('certifications8');
    await page.waitForTimeout(600);
    await cat.click({ force: true });
    await expect(page.locator('.layer .sys:not(.cat):visible')).toHaveCount(8);
    await page.waitForTimeout(900);
    expect(await coveredChips(page)).toEqual([]);
  });
}

test('with reduced motion a category still hands over the focus, both ways', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openExperience(page, '/es/');
  const cat = page.locator('.layer .cat[data-cat="certificaciones"]');
  await expect(cat).toBeVisible();
  await cat.click({ force: true });
  await expect(page.locator('.layer .sys[data-sys^="Google AI Essentials"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(cat).toBeFocused();
});

test('with reduced motion Enter on a category of a single system opens it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openExperience(page, '/es/');
  const cat = page.locator('.layer .cat[data-cat="formación académica"]');
  await expect(cat).toBeVisible();
  await cat.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog[data-reader]')).toBeVisible();
  await page.locator('[data-reader-back]').click();
  await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
  await expect(page.locator('.hero')).toHaveAttribute('data-arm', '');
  await expect(cat).toBeFocused();
});

test('each galaxy label carries its section bullet', async ({ page }) => {
  await page.goto('/en/');
  const marks = await page
    .locator('nav#systems a.lbl .mk')
    .evaluateAll((els) => els.map((el) => el.textContent));
  expect(marks).toEqual(['@', 'Δ', '</>', '{}', '→']);
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  test(`the home is the constellation alone, one screen at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/en/');
    await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
    await expect(page.locator('main > *')).toHaveCount(1);
    await expect(page.locator('footer.site, #work, #trace')).toHaveCount(0);
    const [scroll, inner] = await page.evaluate(() => [
      document.documentElement.scrollHeight,
      window.innerHeight,
    ]);
    expect(scroll).toBeLessThanOrEqual(inner);
  });
}

test('#contact opens the contact galaxy and its window, from the URL and from the header', async ({
  page,
}) => {
  await page.goto('/en/#contact');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  const reader = page.locator('dialog[data-reader]');
  await expect(reader).toBeVisible();
  await expect(reader.locator('a[href="/cv/cv-en.pdf"]')).toBeAttached();
  await expect(reader.locator('[data-port-title]')).toHaveText('Contact');
  const panel = page.locator('#p-contact');
  await page.keyboard.press('Escape');
  await expect(reader).toBeHidden();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await page.locator('header nav a[href="/en/#contact"]').click();
  await expect(reader).toBeVisible();
  await expect(panel).toBeVisible();
});

test.describe('reader window', () => {
  const ready = (page: import('@playwright/test').Page) =>
    expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });

  test("a galaxy's button opens its full text over the dimmed galaxy; Esc stays in place", async ({
    page,
  }) => {
    await page.goto('/en/');
    await ready(page);
    await pickGalaxy(page, 'about');
    const go = page.locator('#p-about a.go');
    await expect(go).toBeVisible();
    // the galaxy rests on the centre of the sky its panel leaves free
    const nameX = async () => {
      const b = await page.locator('.layer .gcore').boundingBox();
      return b ? b.x + b.width / 2 : 0;
    };
    await expect
      .poll(async () => Math.abs((await nameX()) - ((page.viewportSize()?.width ?? 0) - 440) / 2))
      .toBeLessThan(3);
    await go.click();
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible();
    await expect(page).toHaveURL(/#about$/);
    // it opened in one move: the galaxy landed on the screen's centre and rode up to its place
    await expect(page.locator('.hero')).toHaveAttribute('data-land', 'centre');
    const ride = await reader.evaluate((d) => Number.parseFloat(d.style.getPropertyValue('--d')));
    expect(ride).toBeGreaterThan(0);
    await expect(reader.locator('[data-reader-crumb]')).toHaveText('home / about');
    await expect(reader.locator('.about-cols p').first()).toBeVisible();
    // the session's prompt lines belong to the page, not to the window
    await expect(reader.locator('.user, .tool')).toHaveCount(0);
    // its head is a porthole onto its galaxy, which keeps running behind it
    await expect(reader.locator('[data-reader-port]')).toBeVisible();
    await expect(reader.locator('[data-port-title]')).toHaveText('About');
    await expect(reader.locator('[data-port-kicker]')).toHaveText(
      'Software engineering · Applied AI',
    );
    await expect(page.locator('.hero')).toHaveAttribute('data-running', 'true');
    // the section's panel and the dock step aside while the window is open
    await expect(page.locator('#p-about')).toHaveCSS('transform', /matrix\(1, 0, 0, 1, \d+/);
    await expect(page.locator('[data-dock]')).toHaveCSS('opacity', '0');
    // Esc folds the window back into its line, then closes it
    await page.keyboard.press('Escape');
    await expect(reader).toHaveClass(/folding/);
    await expect(reader).toBeHidden();
    await expect(page.locator('#p-about')).toHaveCSS('transform', 'none');
    await expect(page.locator('[data-dock]')).toHaveCSS('opacity', '1');
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
    await expect(page.locator('.hero')).toHaveAttribute('data-land', 'panel');
    await expect(page.locator('#p-about')).toBeVisible();
    await expect(go).toBeFocused();
  });

  test('the header travels to a galaxy and opens its window; a project in it travels on', async ({
    page,
  }) => {
    await page.goto('/en/');
    await ready(page);
    await page.locator('header nav a[href="/en/#projects"]').click();
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible();
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
    // a section's window has a porthole onto its galaxy too; the page's title repeats it
    await expect(reader.locator('[data-reader-port]')).toBeVisible();
    await expect(reader.locator('[data-port-title]')).toHaveText('Projects');
    await expect(page.locator('.hero')).toHaveAttribute('data-running', 'true');
    await expect(reader.locator('.page-top h1').first()).toBeAttached();
    expect(
      (await reader.locator('.page-top h1').first().boundingBox())?.height ?? 0,
    ).toBeLessThanOrEqual(1);
    await reader.locator('a[href="/en/projects/agent-harness/"]').first().click();
    await expect(page).toHaveURL(/#projects\/agent-harness$/, { timeout: 10000 });
    await expect(reader).toBeVisible();
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '2');
    await expect(reader.locator('h1')).toContainText(/agent harness/i);
    // reading closes the porthole into a badge
    const port = reader.locator('[data-reader-port]');
    await expect(port).toBeVisible();
    const open = (await port.boundingBox())?.height ?? 0;
    await reader.locator('[data-reader-body]').evaluate((b) => b.scrollTo(0, 400));
    await expect.poll(async () => (await port.boundingBox())?.height ?? 0).toBeLessThan(open / 2);
    // "← back" closes the window and climbs to the galaxy
    await reader.locator('[data-reader-back]').click();
    await expect(reader).toBeHidden();
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
  });

  test("a shared URL lands on the planet with its window open; the browser's Back climbs to the galaxy", async ({
    page,
  }) => {
    await page.goto('/en/');
    await ready(page);
    await page.goto('/en/#projects/agent-harness');
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '2');
    await page.goBack();
    await expect(reader).toBeHidden();
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
    await expect(page.locator('#p-projects')).toBeVisible();
  });

  test('"← back" is the only way out a window shows, and a system never rests without its window', async ({
    page,
  }) => {
    await page.goto('/en/#about/my%20profile');
    const reader = page.locator('dialog[data-reader]');
    const hero = page.locator('.hero');
    await expect(reader).toBeVisible({ timeout: 10000 });
    await expect(reader.locator('.rbar button')).toHaveText(['← back']);
    await expect(page.locator('#p-system')).toHaveCount(0);
    // Activate it during landing. The bar moves under the pointer as the window unfolds.
    await reader.locator('[data-reader-back]').press('Enter');
    await expect(reader).toBeHidden();
    await expect(hero).toHaveAttribute('data-lv', '1');
    await expect(page.locator('#p-about')).toBeVisible();
    await expect(page).toHaveURL(/\/en\/$/);
    // a click on the dimmed universe leaves the same way
    await page.locator('.layer .sys[data-sys="my profile"]').click({ force: true });
    await expect(reader).toBeVisible({ timeout: 10000 });
    await expect(reader).not.toHaveClass(/\bunfolding\b/);
    await page.mouse.click(4, 4);
    await expect(reader).toBeHidden();
    await expect(hero).toHaveAttribute('data-lv', '1');
    // a section's window has the same button, and leaves the visitor in its galaxy
    await page.locator('#p-about a.go').click();
    await expect(reader).toBeVisible();
    await expect(reader.locator('.rbar button')).toHaveText(['← back']);
    await reader.locator('[data-reader-back]').click();
    await expect(reader).toBeHidden();
    await expect(hero).toHaveAttribute('data-lv', '1');
    await expect(page.locator('#p-about a.go')).toBeFocused();
  });

  test('a project picked inside a window lands on the centre too, its category already open', async ({
    page,
  }) => {
    await page.goto('/en/');
    await ready(page);
    await page.goto('/en/#projects/crispness-model');
    const reader = page.locator('dialog[data-reader]');
    const hero = page.locator('.hero');
    await expect(reader).toBeVisible({ timeout: 10000 });
    await expect(hero).toHaveAttribute('data-land', 'centre');
    // up to the galaxy (its category stays open), then "see every project" and the project again
    await reader.locator('[data-reader-back]').click();
    await expect(hero).toHaveAttribute('data-lv', '1');
    await expect(hero).toHaveAttribute('data-arm', 'crispness-model');
    await page.locator('#p-projects .go[data-read]').click();
    await expect(reader).toBeVisible();
    await reader.locator('a[href="/en/projects/crispness-model/"]').first().click();
    await expect(hero).toHaveAttribute('data-lv', '2');
    await expect(reader).toBeVisible({ timeout: 10000 });
    await expect(reader.locator('[data-port-title]')).toHaveText('crispness-model');
    await expect(hero).toHaveAttribute('data-land', 'centre');
    // the visitor's close puts it back beside its panel
    await page.keyboard.press('Escape');
    await expect(reader).toBeHidden();
    await expect(hero).toHaveAttribute('data-land', 'panel');
  });

  for (const [sec, other] of [
    ['experience', 'stack'],
    ['stack', 'experience'],
  ] as const) {
    test(`the ${sec} window holds its own section alone, from the top`, async ({ page }) => {
      await page.goto(`/en/#${sec}`);
      const reader = page.locator('dialog[data-reader]');
      const body = reader.locator('[data-reader-body]');
      const port = reader.locator('[data-reader-port]');
      const alone = async () => {
        await expect(reader).toBeVisible({ timeout: 10000 });
        await expect(body.locator(`#r-${sec}`)).toBeAttached();
        await expect(body.locator(`#r-${other}, h1, .prose-plain`)).toHaveCount(0);
        expect(await body.evaluate((b) => b.scrollTop)).toBe(0);
        await expect.poll(async () => (await port.boundingBox())?.height ?? 0).toBeGreaterThan(150);
      };
      await alone();
      // reading on closes the porthole
      await body.evaluate((b) => b.scrollBy(0, 400));
      await expect.poll(async () => (await port.boundingBox())?.height ?? 0).toBeLessThan(100);
      // opened a second time, it is the same
      await page.keyboard.press('Escape');
      await expect(reader).toBeHidden();
      await page.locator(`#p-${sec} a.go`).click();
      await alone();
    });
  }

  test('a window has no way to a full page, not even when its text fails to load', async ({
    page,
  }) => {
    await page.route('**/en/projects/', (r) => r.abort());
    await page.goto('/en/#projects');
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 10000 });
    await expect(reader.locator('.rstatus')).toHaveText(/could not load/i);
    await expect(reader.locator('[data-reader-page], .rstatus a')).toHaveCount(0);
  });

  test("a section's head names each arm, lights the one pointed at and holds still", async ({
    page,
  }) => {
    await page.goto('/en/#stack');
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 10000 });
    await expect(reader.locator('[data-port-kicker]')).toHaveText('19 tools in 5 areas');
    const arms = reader.locator('[data-port-arms]');
    await expect(arms.locator('.parm span')).toHaveText([
      'artificial intelligence4',
      'machine learning4',
      'backend2',
      'languages3',
      'tools6',
    ]);
    await expect(arms).toHaveCSS('opacity', '1');
    // every name is inside the head, and none lies on the section's
    const out = await reader.evaluate((d) => {
      const port = (d.querySelector('[data-reader-port]') as HTMLElement).getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(d.querySelector('[data-port-title]') as HTMLElement);
      const title = range.getBoundingClientRect();
      return [...d.querySelectorAll('.parm span')]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          const inside =
            b.left >= port.left &&
            b.right <= port.right &&
            b.top >= port.top &&
            b.bottom <= port.bottom;
          return !inside || (b.left < title.right && b.bottom > title.top + 2);
        })
        .map((el) => el.textContent);
    });
    expect(out).toEqual([]);
    // the galaxy turns slowly; the pointer only lights an arm, it never moves the camera
    const name = arms.locator('.parm').filter({ hasText: 'backend' });
    const place = () =>
      name.locator('span').evaluate((el) => {
        const b = el.getBoundingClientRect();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      });
    const at = await place();
    await page.mouse.move(at.x, at.y);
    await expect(name).toHaveClass(/\bon\b/);
    await expect(arms.locator('.parm.on')).toHaveCount(1);
    const after = await place();
    expect(Math.hypot(after.x - at.x, after.y - at.y)).toBeLessThan(16);
    // reading closes the head: the names go with it
    await reader.locator('[data-reader-body]').evaluate((b) => b.scrollBy(0, 400));
    await expect(arms).toHaveCSS('opacity', '0');
  });

  test('Back while the galaxy glides in cancels its window', async ({ page }) => {
    await page.goto('/en/');
    await ready(page);
    await pickGalaxy(page, 'about');
    const go = page.locator('#p-about a.go');
    await expect(go).toBeVisible();
    await go.click();
    await page.goBack();
    await page.waitForTimeout(1200);
    await expect(page.locator('dialog[data-reader]')).toBeHidden();
    await expect(page.locator('.hero')).toHaveAttribute('data-land', 'panel');
  });

  test('reading while a category folds lets the fold finish', async ({ page }) => {
    await page.goto('/en/');
    await ready(page);
    const hero = page.locator('.hero');
    await pickGalaxy(page, 'stack');
    await expect(page.locator('#p-stack')).toBeVisible();
    await page.locator('.layer .cat[data-cat="artificial intelligence"]').click({ force: true });
    await expect(hero).toHaveAttribute('data-arm', 'artificial intelligence');
    await page.waitForTimeout(800);
    // Esc folds the category (0.5 s); the window is asked for in the middle of it
    await page.keyboard.press('Escape');
    await page.locator('#p-stack a.go').click({ force: true });
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 5000 });
    await expect(hero).toHaveAttribute('data-arm', '');
  });

  test('Esc while the galaxy glides in cancels its window', async ({ page }) => {
    await page.goto('/en/');
    await ready(page);
    await pickGalaxy(page, 'about');
    const go = page.locator('#p-about a.go');
    await expect(go).toBeVisible();
    await go.click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    await expect(page.locator('dialog[data-reader]')).toBeHidden();
    await expect(page.locator('.hero')).toHaveAttribute('data-land', 'panel');
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
    await expect(page).toHaveURL(/\/en\/$/);
  });

  test('on a phone the room the porthole hands back is its own height', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en/#projects');
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 10000 });
    const port = reader.locator('[data-reader-port]');
    await expect.poll(async () => (await port.boundingBox())?.height ?? 0).toBeGreaterThan(100);
    const open = (await port.boundingBox())?.height ?? 0;
    await reader.evaluate((d) => (d as HTMLElement).style.setProperty('--k', '1'));
    const pad = await reader
      .locator('[data-reader-body]')
      .evaluate((b) => Number.parseFloat(getComputedStyle(b).paddingBottom));
    expect(Math.abs(pad - (56 + open - 64))).toBeLessThan(2);
  });

  test('a short page read to its end keeps its porthole closed', async ({ page }) => {
    await page.goto('/en/#projects');
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 10000 });
    const body = reader.locator('[data-reader-body]');
    await expect(body.locator('.page-top')).toBeAttached();
    // only a little more than the porthole's closing scroll of text below the fold
    await body.evaluate((b) => {
      const text = document.createElement('div');
      text.style.height = `${b.clientHeight + 260 - 64}px`;
      b.replaceChildren(text);
    });
    await body.evaluate((b) => b.scrollTo(0, b.scrollHeight));
    const port = reader.locator('[data-reader-port]');
    await expect.poll(async () => (await port.boundingBox())?.height ?? 0).toBeLessThan(100);
    await page.waitForTimeout(600);
    expect((await port.boundingBox())?.height ?? 0).toBeLessThan(100);
    // the closed porthole's badge is the galaxy's bullet
    await expect(reader.locator('[data-port-mark]')).toHaveText('</>');
    await expect(reader.locator('[data-port-mark]')).toHaveCSS('opacity', '1');
  });

  test('from the 404 the header goes to the universe', async ({ page }) => {
    await page.goto('/fr/');
    const about = page.locator('header nav a', { hasText: '/about' });
    await expect(about).toHaveAttribute('href', '/en/#about');
    await about.click();
    await expect(page.locator('dialog[data-reader]')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#p-about')).toBeVisible();
  });

  test('with reduced motion the window opens at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/#stack');
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 8000 });
    await expect(reader.locator('.rwin')).toHaveCSS('animation-name', 'none');
    await expect(reader.locator('#r-stack')).toBeAttached();
    await expect(reader.locator('[data-reader-port]')).toBeVisible();
    // and closes at once, without folding
    await page.keyboard.press('Escape');
    await expect(reader).toBeHidden({ timeout: 100 });
  });

  test("with reduced motion Esc on a system climbs to the galaxy, on the system's chip", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/#projects/agent-harness');
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 10000 });
    await page.keyboard.press('Escape');
    await expect(reader).toBeHidden();
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
    await expect(page.locator('.layer .sys[data-sys="agent-harness"]')).toBeFocused();
  });

  test("with reduced motion the window's back button hands the focus to the system's chip", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/#projects/agent-harness');
    const reader = page.locator('dialog[data-reader]');
    await expect(reader).toBeVisible({ timeout: 10000 });
    await reader.locator('[data-reader-back]').click();
    await expect(reader).toBeHidden();
    await expect(page.locator('.hero')).toHaveAttribute('data-lv', '1');
    await expect(page.locator('.layer .sys[data-sys="agent-harness"]')).toBeFocused();
  });

  // With reduced motion the next window opens in the task that closed the last one, whose `close`
  // event comes after it.
  test.describe('late close', () => {
    const heim = 'a[href="/en/projects/heim/"]';
    const toHeim = (page: Page) =>
      page.evaluate(() => {
        location.hash = '#projects/heim';
      });
    /** Holds a project's text back until the function it returns is called. */
    async function holdText(page: Page, key: string) {
      let release = () => {};
      const held = new Promise<void>((done) => {
        release = done;
      });
      await page.route(`**/en/projects/${key}/`, async (route) => {
        await held;
        await route.continue();
      });
      return release;
    }

    test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

    for (const entry of ['link', 'hash'] as const)
      for (const way of ['Esc', 'back'] as const)
        test(`a project opened by ${entry} shows its text, and ${way} leaves it`, async ({
          page,
        }) => {
          const release = await holdText(page, 'heim');
          await page.goto('/en/#projects');
          const reader = page.locator('dialog[data-reader]');
          const hero = page.locator('.hero');
          const link = reader.locator(heim).first();
          await expect(link).toBeVisible({ timeout: 10000 });
          if (entry === 'link') await link.click();
          else await toHeim(page);
          await expect(reader.locator('[data-port-title]')).toHaveText('heim');
          await expect(reader.locator('.rstatus')).toBeVisible();
          release();
          await expect(reader.locator('[data-reader-body] h1')).toHaveText('heim');
          await expect(page.locator('html')).toHaveClass(/\breading\b/);
          await expect(hero).toHaveAttribute('data-land', 'centre');
          if (way === 'Esc') await page.keyboard.press('Escape');
          else await reader.locator('[data-reader-back]').click();
          await expect(reader).toBeHidden();
          await expect(page).toHaveURL(/\/en\/$/);
          await expect(hero).toHaveAttribute('data-lv', '1');
          await expect(hero).toHaveAttribute('data-land', 'panel');
          await expect(page.locator('.layer .sys[data-sys="heim"]')).toBeFocused();
        });

    for (const left of ['closed', 'gone to another project'] as const)
      test(`the text of an abandoned window, ${left}, is not shown`, async ({ page }) => {
        const release = await holdText(page, 'heim');
        await page.goto('/en/#projects');
        const reader = page.locator('dialog[data-reader]');
        const h1 = reader.locator('[data-reader-body] h1');
        await expect(reader.locator(heim).first()).toBeVisible({ timeout: 10000 });
        await toHeim(page);
        await expect(reader.locator('[data-port-title]')).toHaveText('heim');
        await expect(reader.locator('.rstatus')).toBeVisible();
        const another = async () => {
          await expect(h1).toHaveText(/agent harness/i);
          await expect(page).toHaveURL(/#projects\/agent-harness$/);
        };
        if (left === 'closed') {
          await page.keyboard.press('Escape');
          await expect(reader).toBeHidden();
        } else {
          await page.evaluate(() => {
            location.hash = '#projects/agent-harness';
          });
          await another();
        }
        const answer = page.waitForResponse('**/en/projects/heim/');
        release();
        await (await answer).finished();
        await page.waitForTimeout(300);
        if (left === 'closed') {
          await expect(reader).toBeHidden();
          await expect(h1).toHaveCount(0);
        } else await another();
      });

    test("the browser's Back from a project shows the projects window again", async ({ page }) => {
      await page.goto('/en/#projects');
      const reader = page.locator('dialog[data-reader]');
      const hero = page.locator('.hero');
      await expect(reader.locator(heim).first()).toBeVisible({ timeout: 10000 });
      await toHeim(page);
      await expect(reader.locator('[data-port-title]')).toHaveText('heim');
      await page.goBack();
      await expect(reader.locator('[data-port-title]')).toHaveText('Projects');
      await expect(reader.locator(heim).first()).toBeVisible();
      await expect(hero).toHaveAttribute('data-land', 'centre');
      await page.keyboard.press('Escape');
      await expect(reader).toBeHidden();
      await expect(page).toHaveURL(/\/en\/$/);
      await expect(page.locator('#p-projects a.go')).toBeFocused();
    });
  });
});

test.describe('resilience', () => {
  test('without WebGL the labels fall back to a plain list of links', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto('/en/');
    await expect(page.locator('html')).toHaveClass(/no-gl/);
    const labels = page.locator('nav#systems a.lbl');
    for (const label of await labels.all()) {
      await expect(label).toBeVisible();
      expect(
        await label.evaluate((el) => getComputedStyle(el.closest('li') as Element).position),
      ).toBe('static');
    }
    expect(errors).toEqual([]);
    await expect(page.locator('.core')).toBeHidden();
  });

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    test(`without WebGL every label is clickable at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
      });
      await page.goto('/en/');
      await expect(page.locator('html')).toHaveClass(/no-gl/);
      const covered = await page.locator('nav#systems a.lbl').evaluateAll((els) =>
        els
          .filter((el) => {
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return !(hit && el.contains(hit));
          })
          .map((el) => el.getAttribute('data-c')),
      );
      expect(covered).toEqual([]);
    });
  }

  test('rotating the phone with a panel open refits the camera', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/');
    await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
    await pickGalaxy(page, 'stack');
    // the camera eases in, so allow one unit either side (software GL is slow under load);
    // it stands back from 95 and 190 because it looks through a longer lens (GAL_LENS, 1.74)
    const r = () => page.locator('[data-constellation]').evaluate((el) => Number(el.dataset.r));
    await expect
      .poll(async () => Math.abs((await r()) - 165), { timeout: 10_000 })
      .toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(async () => Math.abs((await r()) - 331), { timeout: 10_000 })
      .toBeLessThanOrEqual(1);
  });

  test('an open panel survives a resize', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/');
    await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
    await pickGalaxy(page, 'projects');
    const panel = page.locator('#p-projects');
    await expect(panel).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(panel).toBeVisible();
    expect(await panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  });

  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1366, 768],
  ]) {
    test(`Spanish home links fit without overlaps at ${width}×${height}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height });
      await page.goto('/es/');
      await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true');
      await page.evaluate(() => document.fonts.ready);
      const labels = page.locator('#systems .lbl');
      await expect(labels).toHaveCount(5);
      await expect
        .poll(() =>
          labels.evaluateAll((links) => {
            const controls = document.querySelectorAll('.core, header.bar, .dock');
            const boxes = [...links, ...controls].map((el) => el.getBoundingClientRect());
            return (
              boxes
                .slice(0, links.length)
                .every(
                  (r, i) =>
                    r.left >= 0 &&
                    r.top >= 0 &&
                    r.right <= innerWidth &&
                    r.bottom <= innerHeight &&
                    boxes
                      .slice(i + 1)
                      .every(
                        (b) =>
                          r.right <= b.left ||
                          r.left >= b.right ||
                          r.bottom <= b.top ||
                          r.top >= b.bottom,
                      ),
                ) && document.documentElement.scrollWidth <= innerWidth
            );
          }),
        )
        .toBe(true);
    });
  }
});

test('the name is the centre: the largest type in the hero, and it reruns the intro', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/');
  await expect(page.locator('[data-constellation]')).toHaveAttribute('data-state', 'done', {
    timeout: 8000,
  });
  const core = page.locator('[data-core]');
  await expect(core).toHaveText(/Daniel\s*Cardona/i);
  await expect(page.locator('.hero')).not.toContainText(/orchestrator/i);
  const size = (sel: string) =>
    page
      .locator(sel)
      .first()
      .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  expect(await size('[data-core]')).toBeGreaterThan(2 * (await size('a.lbl')) - 4);
  await core.click();
  await expect(page.locator('[data-constellation]')).toHaveAttribute('data-state', 'running');
  await expect(page.locator('a.lbl[data-done]')).toHaveCount(5, { timeout: 8000 });
});
