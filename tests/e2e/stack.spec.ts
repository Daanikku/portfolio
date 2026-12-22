import { expect, test } from '@playwright/test';

// Tool chips link the stack to the projects that use it (src/scripts/tool-filter.ts).
// crispness-model (python, scikit-learn…) and agent-harness (typescript, mcp…) both render.

// Without this flag the pages would open their window (text-pages.spec.ts).
test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem('no-gl', '1')));

test('a project row opens its summary and tools on hover', async ({ page }) => {
  await page.goto('/en/projects/');
  const row = page.locator('.index li').first();
  await expect(row).toBeVisible({ timeout: 10_000 });
  const summary = row.locator('.d');
  const closed = await summary.evaluate((el) => el.getBoundingClientRect().height);
  await row.hover();
  await expect
    .poll(() => row.locator('.x').evaluate((el) => el.getBoundingClientRect().height))
    .toBeGreaterThan(closed + 20);
  await expect(row.locator('.chip').first()).toBeVisible();
});

test('hovering a tool on the about page lights the projects that use it', async ({ page }) => {
  await page.goto('/en/about/');
  const chip = page.locator('.areas .chip[data-tool="mcp"]');
  await chip.scrollIntoViewIfNeeded();
  await chip.hover();
  await expect(page.locator('.used li.tool-hit')).toHaveCount(1);
  await expect(page.locator('.used li.tool-hit')).toContainText('Agent Harness');
  await expect(page.locator('.used li.tool-miss', { hasText: 'Crispness Model' })).toHaveCount(1);
  await page.mouse.move(0, 0);
  await expect(page.locator('.used li.tool-hit')).toHaveCount(0);
});

test('a role opens to its detail with the keyboard', async ({ page }) => {
  await page.goto('/en/about/');
  const role = page.locator('.roles details').first();
  await role.scrollIntoViewIfNeeded();
  await expect(role).toBeVisible({ timeout: 10_000 });
  await expect(role).not.toHaveAttribute('open', '');
  await role.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(role).toHaveAttribute('open', '');
});

test.describe('without JS', () => {
  test.use({ javaScriptEnabled: false });
  test('tool chips are plain links and no project is hidden', async ({ page }) => {
    await page.goto('/en/projects/crispness-model/');
    await expect(page.locator('.meta .chip[data-tool="scikit-learn"]')).toHaveAttribute(
      'href',
      '/en/projects/?tool=scikit-learn',
    );
    await page.goto('/en/projects/?tool=scikit-learn');
    await expect(page.locator('.index > li').first()).toBeVisible();
    await expect(page.locator('.index > li', { hasText: 'Snake Pixel Art' })).toBeVisible();
  });
});
