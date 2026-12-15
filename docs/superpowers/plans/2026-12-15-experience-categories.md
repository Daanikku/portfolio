# Experience Categories Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split Experience into work, education and certifications on the about page, in the galaxy's panel and in the galaxy, so that adding a certificate is one data entry per locale.

**Architecture:** Each `Role` carries its kind and `rolesByKind` groups them; the page, the panel and the galaxy's arms all read that. The galaxy reuses the category chips Stack already has: `grouped` and `categoriesOf` take thresholds, and a list in the data names the galaxies that always show categories.

**Tech Stack:** Astro 7, TypeScript, three.js, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-experience-categories-design.md`

## Global Constraints

- Never run git or `gh`: commit steps hand the user the commands (CLAUDE.md). Branch: `feat/experience-categories`.
- Category order: work, education, certs. Names, en: `work`, `education`, `certifications`; es: `laboral`, `académica`, `certificaciones`. They live in `src/i18n/ui.ts`.
- The default grouping rule (more than 6 systems, arms of 2 or more) and its existing tests do not change. Existing Stack and Projects tests pass unedited.
- No change to the wording of existing entries, no new certificates, no verification links.
- `#experience` stays on the about page's `h2`.
- `prefers-reduced-motion` shows the final state at once.
- Biome: 2-space, single quotes, 100 columns.

## Review Focus

- Eight certificates in one category: every chip is reachable and none overlaps another. → Task 2 e2e with extra certificates.
- The Spanish site, where the accented `académica` links a chip to its panel group: the group still lights. → Task 2 e2e runs on `/es/`.
- Opening a category that holds one system, then Esc: back to the three chips with focus on the one opened. → Task 2 e2e.
- A kind with no entries: no empty heading, arm or chip. → Task 1 unit test.
- A phone-width about page with the longest name, `certificaciones`: no horizontal scroll. → existing `/es/about/` 375px test in `pages.spec.ts`.

---

### Task 1: Roles have a kind, and the about page groups them

**Files:**
- Modify: `src/data/about.ts`, `src/i18n/ui.ts` (after `about.experience`, both locales), `src/pages/[locale]/about.astro:83-103`, `src/styles/global.css` (by `.list.roles`)
- Create: `tests/unit/about.test.ts`
- Test: `tests/e2e/pages.spec.ts`

**Interfaces:**
- Produces, from `src/data/about.ts`:
  - `type RoleKind = 'work' | 'education' | 'certs'`
  - `const KINDS: RoleKind[]` in the order above
  - `type Role = [string, string, string, Org, RoleKind]` (kind goes last, so existing destructuring holds)
  - `rolesByKind(roles: Role[]): { kind: RoleKind; roles: Role[] }[]`
- Produces UI keys `experience.work`, `experience.education`, `experience.certs`.

- [ ] **Step 1: Write the failing unit test** in `tests/unit/about.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { about, KINDS, type Role, rolesByKind } from '../../src/data/about';

const role = (name: string, kind: Role[4]): Role => [name, '2026', '', { mark: 'X' }, kind];

describe('rolesByKind', () => {
  it('orders the kinds and keeps the written order inside each', () => {
    const roles = [role('c1', 'certs'), role('e', 'education'), role('c2', 'certs'), role('w', 'work')];
    expect(rolesByKind(roles).map((g) => [g.kind, g.roles.map((r) => r[0])])).toEqual([
      ['work', ['w']],
      ['education', ['e']],
      ['certs', ['c1', 'c2']],
    ]);
  });
  it('leaves out a kind with no entries', () => {
    expect(rolesByKind([role('c', 'certs')]).map((g) => g.kind)).toEqual(['certs']);
    expect(rolesByKind([])).toEqual([]);
  });
});

describe('experience', () => {
  it('has the same kinds in the same order in both locales', () => {
    const kinds = (l: 'en' | 'es') => about[l].experience.map((r) => r[4]);
    expect(kinds('es')).toEqual(kinds('en'));
    expect(rolesByKind(about.en.experience).map((g) => g.kind)).toEqual(KINDS);
  });
  it('lists the newest certificates first', () => {
    const certs = rolesByKind(about.en.experience).find((g) => g.kind === 'certs');
    const years = certs?.roles.map((r) => Number(r[1])) ?? [];
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });
});
```

- [ ] **Step 2: Run it.** `pnpm vitest run tests/unit/about.test.ts`. Expected: FAIL, `rolesByKind` is not a function.

- [ ] **Step 3: Implement the data.** Add the exports above. Home Power is `work`, Luis Amigó `education`, the other three `certs`. In both locales move EF SET above AWS. Add the UI keys with the names from Global Constraints.

- [ ] **Step 4: Run it again.** Expected: PASS.

- [ ] **Step 5: Write the failing e2e test** in `tests/e2e/pages.spec.ts`

```ts
for (const [path, names] of [
  ['/en/about/', ['work', 'education', 'certifications']],
  ['/es/about/', ['laboral', 'académica', 'certificaciones']],
] as const) {
  test(`${path} groups the experience by kind`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h2#experience')).toBeAttached();
    await expect(page.locator('h3.kind-h')).toHaveText([...names]);
    await expect(page.locator('h3.kind-h + .roles')).toHaveCount(3);
    await expect(page.locator('h3.kind-h + .roles').last().locator('details')).toHaveCount(3);
  });
}
```

- [ ] **Step 6: Run it.** `pnpm e2e tests/e2e/pages.spec.ts --project chromium -g "by kind"`. Expected: FAIL, no `h3.kind-h`. If a preview server was already running, stop your own first: Playwright reuses it and would test an old build.

- [ ] **Step 7: Implement the page.** For each group from `rolesByKind(copy.experience)`, an `<h3 class="label kind-h">` with its UI string, followed by the existing `<ul class="list roles">` markup for that group's roles. Style `.kind-h` like `.used-h` (block, `margin: 28px 0 12px`).

- [ ] **Step 8: Run** the Step 6 command, then `pnpm e2e tests/e2e/stack.spec.ts tests/e2e/pages.spec.ts --project chromium`. Expected: PASS, including the 375px overflow test. Then `pnpm format && pnpm lint && pnpm check && pnpm test`: all pass.

- [ ] **Step 9: Hand the user the commit commands**

```bash
git add src/data/about.ts src/i18n/ui.ts "src/pages/[locale]/about.astro" src/styles/global.css tests/unit/about.test.ts tests/e2e/pages.spec.ts
git commit -m "feat: group the experience by kind on the about page"
```

---

### Task 2: The experience galaxy and its panel show the categories

**Files:**
- Modify: `src/scripts/constellation/layout.ts:146-173`, `src/scripts/constellation/scene.ts` (`Config`, `detail()` ~556), `src/data/constellation.ts`, `src/components/Constellation.astro` (galaxies, config, experience panel), `src/styles/global.css` (by `.cpanel .areas`), `CLAUDE.md`
- Test: `tests/unit/constellation-layout.test.ts`, `tests/e2e/hero.spec.ts`

**Interfaces:**
- Consumes: `rolesByKind`, the `experience.*` UI keys.
- Produces:
  - `const CAT_MIN = 2` in `layout.ts`
  - `categoriesOf(arms: Arm[], min = CAT_MIN): GalaxyCategory[]`
  - `grouped(arms: Arm[], limit = GROUP_LIMIT, min = CAT_MIN): boolean`
  - `const CATEGORISED: SectionId[] = ['experience']` in `src/data/constellation.ts`
  - `categorised: SectionId[]` in the scene's `Config`

- [ ] **Step 1: Write the failing unit test** in the `categories` block of `constellation-layout.test.ts`

```ts
it('can make a category of every arm, for a galaxy that always shows them', () => {
  const few = [
    { name: 'work', items: many(1) },
    { name: 'education', items: many(1) },
    { name: 'certifications', items: many(3) },
  ];
  expect(grouped(few)).toBe(false);
  expect(grouped(few, 0, 1)).toBe(true);
  expect(categoriesOf(few, 1).map((c) => [c.name, c.count])).toEqual([
    ['work', 1],
    ['education', 1],
    ['certifications', 3],
  ]);
});
```

- [ ] **Step 2: Run it.** `pnpm vitest run tests/unit/constellation-layout.test.ts`. Expected: FAIL on `grouped(few, 0, 1)` or the category list.

- [ ] **Step 3: Implement the two thresholds** in `layout.ts`. `grouped` passes `min` on to `categoriesOf`. Update both doc comments.

- [ ] **Step 4: Run it again.** Expected: PASS, with the older tests unedited.

- [ ] **Step 5: Write the failing e2e tests** in `hero.spec.ts`, after the "six systems or fewer" test

```ts
test('the experience galaxy always shows its categories, also one of a single system', async ({
  page,
}) => {
  await page.goto('/es/');
  const hero = page.locator('.hero');
  await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await page.locator('a.lbl[data-c="experience"]').click({ force: true });
  const panel = page.locator('#p-experience');
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-arm] h3')).toHaveText([
    'laboral',
    'académica',
    'certificaciones',
  ]);
  await expect(page.locator('.layer .cat')).toHaveText([
    'laboral1',
    'académica1',
    'certificaciones3',
  ]);
  const cat = page.locator('.layer .cat[data-cat="académica"]');
  await expect(cat).toBeVisible();
  await cat.click({ force: true });
  await expect(hero).toHaveAttribute('data-arm', 'académica');
  await expect(panel.locator('[data-arm="académica"]')).toHaveClass(/\bon\b/);
  await expect(page.locator('.layer .sys[data-sys^="Ingeniería de Sistemas"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(hero).toHaveAttribute('data-arm', '');
  await expect(cat).toBeFocused();
});

test('eight certificates unfold without overlapping', async ({ page }) => {
  // the page's config with five more certificates than the real data has
  await page.addInitScript(() => {
    const parse = JSON.parse;
    JSON.parse = (...args: Parameters<typeof parse>) => {
      const v = parse(...args);
      const certs = v?.galaxies?.experience?.at(-1);
      if (certs)
        for (let k = 1; k <= 5; k++) certs.items.push({ label: `Extra certificate ${k} · Org` });
      return v;
    };
  });
  await page.goto('/en/');
  await expect(page.locator('.hero')).toHaveAttribute('data-ready', 'true', { timeout: 8000 });
  await page.locator('a.lbl[data-c="experience"]').click({ force: true });
  const cat = page.locator('.layer .cat[data-cat="certifications"]');
  await expect(cat).toHaveText('certifications8');
  await expect(cat).toBeVisible();
  await cat.click({ force: true });
  const chips = page.locator('.layer .sys:not(.cat):visible');
  await expect(chips).toHaveCount(8);
  const overlaps = () =>
    chips.evaluateAll((els) => {
      const r = els.map((e) => e.getBoundingClientRect());
      return r.flatMap((a, i) =>
        r
          .slice(i + 1)
          .filter(
            (b) =>
              a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1,
          ),
      ).length;
    });
  await expect.poll(overlaps, { timeout: 8000 }).toBe(0);
});
```

- [ ] **Step 6: Run them.** `pnpm e2e tests/e2e/hero.spec.ts --project chromium -g "always shows its categories|eight certificates"`. Expected: FAIL, no `[data-arm] h3` and no `certifications` chip.

- [ ] **Step 7: Implement the galaxy.** In `Constellation.astro`, the experience arms are one per group: `name` is its UI string, `items` its role titles as labels. Pass `categorised: CATEGORISED` in the config. In `detail()`, a section listed there uses `grouped(arms, 0, 1)` and `categoriesOf(arms, 1)`; the rest keep the defaults.

- [ ] **Step 8: Implement the panel.** One `<div class="kind" data-arm={name}>` per group, holding an `<h3>` and the existing `ul.rows`. `data-arm` must be the same string as the arm's name: `syncArm` matches on it. The name sits above its rows. Give `h3` the type styles of `.areas dt`, and give `.cpanel .kind` the same padding, transition, `.on` highlight and reduced-motion rule as `.cpanel .areas > div`, by sharing those selectors.

- [ ] **Step 9: Run** the Step 6 command. Expected: PASS. If the eight chips overlap, fix it in `unstack`/`separate`, not by loosening the test.

- [ ] **Step 10: Look at it** in `pnpm dev`, at `/es/` and `/en/about/`, at 1440×900 and 390×844: the three chips, an open category, the panel's headings and the reader window. No clipped names. Check once with reduced motion.

- [ ] **Step 11: Update `CLAUDE.md`.** In the constellation data bullet, say that experience is grouped by `RoleKind` through `rolesByKind`, that a new entry goes in both locales of `src/data/about.ts`, and that `CATEGORISED` lists the galaxies that always show their categories.

- [ ] **Step 12: Run everything.** `pnpm format`, then `pnpm lint && pnpm check && pnpm test && pnpm build`, then `pnpm e2e`. Expected: all pass.

- [ ] **Step 13: Hand the user the commit commands**

```bash
git add src/scripts/constellation/layout.ts src/scripts/constellation/scene.ts src/data/constellation.ts src/components/Constellation.astro src/styles/global.css CLAUDE.md tests/unit/constellation-layout.test.ts tests/e2e/hero.spec.ts
git commit -m "feat: show the experience categories in its galaxy and panel"
```
