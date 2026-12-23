import { expect, test } from '@playwright/test';

const input = (page: import('@playwright/test').Page) => page.getByRole('combobox');

for (const combo of ['Control+k', 'Meta+k']) {
  test(`${combo} focuses the dock input`, async ({ page }) => {
    await page.goto('/en/');
    await page.locator('body').click({ position: { x: 5, y: 300 } });
    await page.keyboard.press(combo);
    await expect(input(page)).toBeFocused();
  });
}

test('typing / opens the command listbox; arrows move the active option; Enter runs it', async ({
  page,
}) => {
  await page.goto('/en/');
  const box = input(page);
  await box.focus();
  await box.pressSequentially('/');
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  const options = list.getByRole('option');
  expect(await options.count()).toBeGreaterThanOrEqual(10);

  await box.press('ArrowDown');
  const first = await box.getAttribute('aria-activedescendant');
  expect(first).toBeTruthy();
  await box.press('ArrowDown');
  const second = await box.getAttribute('aria-activedescendant');
  expect(second).toBeTruthy();
  expect(second).not.toBe(first);
  await expect(page.locator(`#${second}`)).toHaveAttribute('aria-selected', 'true');

  // Narrow to /about, select it with the arrow, run it with Enter.
  await box.fill('/abo');
  await box.press('ArrowDown');
  const active = await box.getAttribute('aria-activedescendant');
  await expect(page.locator(`#${active}`)).toContainText('/about');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/en\/#about$/, { timeout: 15_000 });
});

test('prefix matches come first, then command and description matches in list order', async ({
  page,
}) => {
  await page.goto('/en/');
  await input(page).fill('  /P ');
  const options = page.getByRole('option');
  await expect(options.nth(0)).toContainText('/portfolio');
  await expect(options.nth(1)).toContainText('/help');
  await expect(options.nth(2)).toContainText('/home');
  await expect(options.filter({ hasText: '/portfolio' })).toHaveCount(1);
});

const opened = (page: import('@playwright/test').Page) =>
  expect(page.locator('dialog[data-reader]')).toBeVisible({ timeout: 15_000 });

for (const locale of ['en', 'es'] as const) {
  test(`/about + Enter on /${locale}/ travels to its window, without a page load`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/`);
    await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 10_000 });
    await page.evaluate(() => {
      (window as unknown as { stay: number }).stay = 1;
    });
    const box = input(page);
    await box.fill('/about');
    await box.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/${locale}/#about$`), { timeout: 15_000 });
    await opened(page);
    expect(await page.evaluate(() => (window as unknown as { stay?: number }).stay)).toBe(1);
  });
}

test('/<project-slug> opens the case study', async ({ page }) => {
  await page.goto('/es/');
  const box = input(page);
  await box.fill('/crispness-model');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/es\/#projects\/crispness-model$/, { timeout: 15_000 });
  await opened(page);
});

test('without WebGL a command goes to the text', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/en/');
  await expect(page.locator('html.no-gl')).toBeAttached();
  const box = input(page);
  await box.fill('/about');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/en\/about\/$/);
});

test('/lang switches to the same page in the other locale', async ({ page }) => {
  await page.goto('/en/');
  const box = input(page);
  await box.fill('/lang');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/es\/$/);
});

test('free text gets the no-answers-yet reply in the polite live region', async ({ page }) => {
  await page.goto('/en/');
  const box = input(page);
  await box.fill('what is your favourite vector db?');
  await box.press('Enter');
  const live = page.locator('[aria-live="polite"][data-dock-reply]');
  await expect(live).toContainText(/can't answer questions yet/i);
  await expect(page).toHaveURL(/\/en\/$/);
});

test('free text on /es/ gets the Spanish reply', async ({ page }) => {
  await page.goto('/es/');
  const box = input(page);
  await box.fill('hola');
  await box.press('Enter');
  await expect(page.locator('[data-dock-reply]')).toContainText(/no puedo responder preguntas/i);
});

test('Escape closes the listbox, then blurs the input', async ({ page }) => {
  await page.goto('/en/');
  const box = input(page);
  await box.focus();
  await box.pressSequentially('/');
  await expect(page.getByRole('listbox')).toBeVisible();
  await box.press('Escape');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(box).toBeFocused();
  await box.press('Escape');
  await expect(box).not.toBeFocused();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the dock is hidden and header nav links still work', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('[data-dock]')).toBeHidden();
    await page.locator('header nav a', { hasText: 'projects' }).click();
    await expect(page).toHaveURL(/\/en\/projects\/$/);
  });
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the dock does not cover the last line of the footer', async ({ page }) => {
    await page.goto('/fr/');
    await expect(page.locator('[data-dock]')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const footerBottom = await page
      .locator('footer.site .row2 > :last-child')
      .evaluate((el) => el.getBoundingClientRect().bottom);
    const dockTop = await page
      .locator('[data-dock] form')
      .evaluate((el) => el.getBoundingClientRect().top);
    expect(footerBottom).toBeLessThanOrEqual(dockTop);
  });
});

test('/graph reruns the orchestrator in the hero', async ({ page }) => {
  await page.goto('/en/');
  const orch = page.locator('[data-constellation]');
  await expect(orch).toHaveAttribute('data-state', 'done', { timeout: 8000 });
  // the rerun happens in place: no navigation
  await page.evaluate(() => {
    (window as unknown as { stay: number }).stay = 1;
  });
  const box = input(page);
  await box.fill('/graph');
  await box.press('Enter');
  await expect(orch).toHaveAttribute('data-state', 'running');
  await expect(orch).toHaveAttribute('data-state', 'done', { timeout: 8000 });
  await expect(page.locator('a.lbl[data-done]')).toHaveCount(5);
  expect(await page.evaluate(() => (window as unknown as { stay?: number }).stay)).toBe(1);
});
