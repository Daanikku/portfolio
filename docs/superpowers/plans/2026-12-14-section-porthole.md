# Mirilla en las ventanas de sección — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every section's reader window opens with the porthole head that systems already have, framing the section's live galaxy, opened in one move.

**Architecture:** Reuse the existing porthole (`ReaderView.port`, `.reader.port` CSS, `framePort`, `centred` landing) and generalise it from level 2 (system) to level 1 (galaxy). No second renderer.

**Tech Stack:** Astro 7, TypeScript, three.js, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-section-porthole-design.md`

## Global Constraints

- Never run git or `gh`: commit steps hand the user the commands (CLAUDE.md).
- Every animation honours `prefers-reduced-motion` (final state at once).
- UI strings go in `src/i18n/ui.ts` (en and es), not inline.
- three.js stays lazy-loaded; no new renderer or canvas.
- The branch already has uncommitted work in `scene.ts` and `hero.spec.ts`: build on it, never revert it.
- Biome: 2-space, single quotes, 100 columns.

## Review Focus

- Opening Experience or Stack (`/about` scrolled to an anchor): the porthole must start open, not as a badge. → Task 1 unit test + Task 3 e2e.
- Opening a section from inside a category (`data-arm` set): the galaxy still frames and returns. → Task 3 e2e via `crispness-model` test (up → `#p-projects .go`).
- Window → link to a project → window again: `centred` must hand over from galaxy to system without the galaxy jumping. → existing "header travels…" test keeps passing.
- Reduced motion: the section window opens at once with the porthole in place. → existing reduced-motion test extended in Task 3.
- Phone width: porthole fit on a narrow, tall screen (`galView()` is 170 on mobile). → manual check in Task 4 at 390×844.

---

### Task 1: The porthole closes from where the window opened

**Files:**
- Modify: `src/scripts/constellation/reader.ts` (scroll listener ~181, `fill` ~201, `open` ~228)
- Test: `tests/unit/constellation-reader.test.ts` (create)

**Interfaces:**
- Produces: `export function portK(scrollTop: number, start: number, closeAt = 200): number` in `reader.ts`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { portK } from '../../src/scripts/constellation/reader';

describe('portK', () => {
  it('is 0 where the window opened, also at an anchor', () => {
    expect(portK(0, 0)).toBe(0);
    expect(portK(900, 900)).toBe(0);
  });
  it('closes over 200px of reading from there', () => {
    expect(portK(100, 0)).toBe(0.5);
    expect(portK(1000, 900)).toBe(0.5);
    expect(portK(1200, 900)).toBe(1);
  });
  it('stays open when scrolled above where it opened', () => {
    expect(portK(400, 900)).toBe(0);
  });
});
```

- [ ] **Step 2:** `pnpm vitest run tests/unit/constellation-reader.test.ts` → FAIL (`portK` not exported).
- [ ] **Step 3:** Implement `portK` (clamp to [0, 1]). In `createReader` keep `let start = 0`; set it to `body.scrollTop` after `open` resets it and after `fill` scrolls to the anchor; the scroll listener calls `setK(portK(body.scrollTop, start, CLOSE_AT))`.
- [ ] **Step 4:** Same command → PASS; `pnpm check` clean.
- [ ] **Step 5:** Hand the user: `git add src/scripts/constellation/reader.ts tests/unit/constellation-reader.test.ts` and `git commit -m "feat: close the porthole from where the window opened"`.

### Task 2: A section's window frames its galaxy

**Files:**
- Modify: `src/i18n/ui.ts` (en + es), `src/components/Constellation.astro` (config.copy), `src/scripts/constellation/scene.ts` (`Config.copy`, `viewFor` ~1170, `frame` ~1592, `framePort` ~1562, galaxy labels in the frame loop), `src/styles/global.css` (after `.reader.port .rsys h2` ~1178)
- Test: `tests/e2e/hero.spec.ts`

**Interfaces:**
- Consumes: Task 1's `portK` (indirectly, through the reader).
- Produces: `Config.copy.galaxy: string`, `Config.copy.systems: string`; `framePort` handles `state.lv === 1`.

- [ ] **Step 1: Update the e2e tests (fail first)**
  - In "a galaxy's button opens its full text…": replace `data-running` `'false'` with `'true'`; add
    `await expect(reader.locator('[data-reader-port]')).toBeVisible();`
    `await expect(reader.locator('[data-port-title]')).toHaveText('About');`
    `await expect(reader.locator('[data-port-kicker]')).toHaveText(/^galaxy · \d+ systems$/);`
  - In "the header travels to a galaxy…": replace the "no porthole" lines with porthole visible, title `Projects`, `data-running` `'true'`, and
    `expect((await reader.locator('.page-top h1').boundingBox())?.height ?? 0).toBeLessThanOrEqual(1);`
  - In "#contact opens…": `await expect(reader.locator('[data-port-title]')).toHaveText('Contact');`
- [ ] **Step 2:** `pnpm e2e tests/e2e/hero.spec.ts --project chromium` → those three FAIL.
- [ ] **Step 3: Implement**
  - `ui.ts`: `'hero.galaxy': 'galaxy'` / `'galaxia'`, `'hero.systems': 'systems'` / `'sistemas'`; pass both in `Constellation.astro`'s `copy`.
  - `viewFor`: without `r.sys`, `port = { kicker: \`${copy.galaxy} · ${detail(i).systems.length} ${copy.systems}\` }`.
  - `frame`: `const port = state.lv >= 1 && !anim ? reader.port : null;`.
  - `framePort`: at level 1 the framed radius is `DET_R` (not the outer orbit) and `landed` uses `galView()`; fit is `Math.min(rect.width * 0.4, rect.height * 1.3)` (the galaxy is seen at `ph ≈ 1.02`, about half as tall as wide) — tune visually in Task 4.
  - Galaxy labels (category chips and system tags in the level-1 loop): opacity 0 while `port` is set at level 1.
  - `global.css`: `.reader.port .rbody .page-top .sec-head h1[data-repeat]` joins the sr-only rule; in `projects/index.astro` add `data-repeat` to the `AsciiTitle` h1 (pass it through if `AsciiTitle` does not spread props). About's h1 keeps showing.
- [ ] **Step 4:** Same e2e command → PASS; `pnpm test && pnpm check && pnpm lint` clean.
- [ ] **Step 5:** Hand the user: `git add -A src tests` and `git commit -m "feat: frame a section's galaxy in its window's porthole"`.

### Task 3: A section's window opens in one move

**Files:**
- Modify: `src/scripts/constellation/scene.ts` (`aim` ~684, `read` ~1224, `travel` ~1243, the `.go[data-read]` handler ~1281)
- Test: `tests/e2e/hero.spec.ts`

**Interfaces:**
- Consumes: Task 2's level-1 `framePort`, `RIDE_DELAY` from `reader.ts`.
- Produces: `function glideIn(then: () => void): void` in `scene.ts`: at level 1, set `centred = true`, `aim()`, play a 0.45 s move of `rig.ox/oy` to the centre on the travel curve, call `then` when `RIDE_DELAY` ms remain (once).

- [ ] **Step 1: Extend the e2e tests (fail first)**
  - "a galaxy's button opens…": after `go.click()`, `await expect(page.locator('.hero')).toHaveAttribute('data-land', 'centre');` and `--d` > 0 (same evaluate as the system test); after Esc, `data-land` is `'panel'`.
  - New test "experience opens at its anchor with the porthole open": `goto('/en/#experience')`, reader visible, `port.boundingBox().height` > 150.
  - Reduced-motion test: also assert `[data-reader-port]` visible.
- [ ] **Step 2:** Run the hero e2e → the new assertions FAIL.
- [ ] **Step 3: Implement**
  - `aim`: `hero.dataset.land = centred ? 'centre' : 'panel'`; the centre branch applies at level 1 too (`goal.r` stays `galView()` there).
  - `read(r, …)` for a section route at level 1: `glideIn(() => { reading = r; reader.open(viewFor(r)); setRunning(); })` (history update stays immediate). Systems keep their own path (`enterSystem` already centres).
  - With `reduce`, `glideIn` lands and calls `then` at once.
  - `onClose` already resets `centred` and calls `aim()`; `enterSystem` from a section window sets its own `centred`.
- [ ] **Step 4:** Full hero e2e → PASS.
- [ ] **Step 5:** Hand the user: `git add src/scripts/constellation/scene.ts tests/e2e/hero.spec.ts` and `git commit -m "feat: open a section's window in one move with its galaxy"`.

### Task 4: Verify

- [ ] `pnpm lint && pnpm check && pnpm test && pnpm build` → all clean.
- [ ] `pnpm e2e` → all projects green.
- [ ] `pnpm dev`, check in the browser at desktop and 390×844: each of the five sections, Esc back, scroll to badge, the galaxy sits inside the porthole (tune the fit in `framePort` if not).
