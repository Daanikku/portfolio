import { expect, test } from '@playwright/test';

// Tool chips link the stack to the projects that use it (src/scripts/tool-filter.ts).
// Runs against the drafts build, so rag-evals (python, pgvector…) and agent-sample
// (typescript, mcp…) both render.

test('?tool= dims the projects that do not use the tool, and the chip clears it', async ({
  page,
}) => {
  await page.goto('/en/projects/?tool=pgvector');
  const bar = page.locator('[data-tool-filter]');
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('pgvector');
  const rows = page.locator('.index li');
  await expect(rows.filter({ hasText: 'RAG-Evals' })).not.toHaveClass(/\boff\b/);
  await expect(rows.filter({ hasText: 'Triage Agent' })).toHaveClass(/\boff\b/);
  await bar.locator('a').click();
  await expect(bar).toBeHidden();
  await expect(page.locator('.index li.off')).toHaveCount(0);
  expect(new URL(page.url()).search).toBe('');
});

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
  await expect(page.locator('.used li.tool-hit')).toContainText('Triage Agent');
  await expect(page.locator('.used li.tool-miss')).toContainText('RAG-Evals');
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
    await page.goto('/en/projects/rag-evals/');
    await expect(page.locator('.meta .chip[data-tool="pgvector"]')).toHaveAttribute(
      'href',
      '/en/projects/?tool=pgvector',
    );
    await page.goto('/en/projects/?tool=pgvector');
    await expect(page.locator('[data-tool-filter]')).toBeHidden();
    await expect(page.locator('.index li.off')).toHaveCount(0);
  });
});
