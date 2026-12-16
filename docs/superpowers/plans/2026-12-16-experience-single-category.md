# Experience Single-Item Category Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clicking an Experience category that holds exactly one item goes straight into that item.

**Architecture:** The decision lives in `enterCategory` in `scene.ts`, the one path shared by the chip, the keyboard and the star. It hands over to the existing `enterSystem` with the category left closed (`state.arm` stays -1), so climbing back lands on the three categories. `travel` (hash links) follows the same rule.

**Tech Stack:** TypeScript, three.js, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-experience-single-category-design.md`

## Global Constraints

- The rule depends on the count: exactly 1 enters directly; 2 or more unfold as today.
- No change to chip looks or text (the "1" included), the side panel, or the other galaxies.
- Never run git. Give the user the commands.
- `prefers-reduced-motion` shows the final state instantly, focus included.

## Review Focus

- Shared link to a single item: opens it, and going back shows the categories with none open.
- Keyboard with reduced motion: Enter opens the item; climbing back returns focus to the category chip.
- Certifications (3): still unfolds, folds and returns focus.
- A single category that gains a second item: unfolds again.
- Going back from a certificate: still lands in the open certifications category.

---

### Task 1: Direct entry to a single-item category

**Files:**
- Modify: `src/scripts/constellation/scene.ts` (`enterCategory` ~1036, `back` ~1058, `syncArm` ~1235, `travel` ~1467)
- Test: `tests/e2e/hero.spec.ts` (~232-375)

**Interfaces:**
- Consumes: `catFor(D, s)`, `enterSystem(sys, then?)`, `focusChip(tag)`, all in `scene.ts`.
- Produces: `onlyOf(D: Detail, a: number): Detail['systems'][number] | undefined`, the system of arm `a` when its category has `count === 1`, else undefined.

- [ ] **Step 1: Write the failing tests** in `hero.spec.ts`. `openExperience` takes a fourth parameter, `jobs = 0`, that pushes that many `{ label: 'Extra job k · Org' }` into the first arm.

  Shared assertion, `backToCategories(page, name)`: Escape closes `dialog[data-reader]`; `.hero` still has `data-lv="2"`; Escape again gives `data-lv="1"`, `data-arm=""`, three visible `.layer .cat`, and the chip `name` focused.

  - Rewrite `the experience galaxy always shows its categories, also one of a single system`: keep the heading and chip text assertions; move the open/fold/focus assertions to `certificaciones` (first system `Google AI Essentials · Google`).
  - `a category of a single system goes straight into it`: for `experiencia laboral` (`Semi Junior…`) and `formación académica` (`Ingeniería de Sistemas…`), click the chip; the dialog is visible, the URL matches `/#experience\/` plus the encoded label start, `data-arm` is `""`; then `backToCategories`.
  - `a link to a category's only system climbs back to the categories`: go to `/es/#experience/<encodeURIComponent('Ingeniería de Sistemas · Universidad Católica Luis Amigó')>`; the dialog is visible; then `backToCategories`.
  - `a category unfolds again once it holds two systems`: `openExperience(page, '/es/', 0, 1)`, click `experiencia laboral`; `data-arm` is `experiencia laboral`, two visible `.layer .sys:not(.cat)`, dialog hidden.
  - `a certificate climbs back to its open category`: open `certificaciones`, then its first system; after both Escapes `data-arm` is `certificaciones` and that system is focused.
  - Reduced motion: point the existing test at `certificaciones`, and add one that focuses `formación académica`, presses Enter, sees the dialog, then `backToCategories`.
  - `every experience chip can be tapped…`: drop `experiencia laboral` from the loop, since it no longer unfolds.

- [ ] **Step 2: Run and see the new direct-entry tests fail**

  Run: `pnpm e2e tests/e2e/hero.spec.ts --project chromium -g "categor|experience|certificate"`
  Expected: the direct-entry, link and reduced-motion Enter tests FAIL; the rest pass.

- [ ] **Step 3: Implement in `scene.ts`**
  - Add `onlyOf` beside `catFor`.
  - `enterCategory`: after the `catFor` guard, if `onlyOf(D, a)` exists, call `enterSystem(it, then)` and return. `state.arm` is not touched.
  - `travel`: `want` is `sys.a` only when the system has a category and `onlyOf` is undefined; otherwise -1.
  - `back`, level 2 → 1: when the system left is its category's only one, `focusChip` that category's tag; otherwise focus the system's button as today.
  - `syncArm`: no `aria-expanded` on a single-item category, because it opens a window and never expands.

- [ ] **Step 4: Run the Step 2 command again.** Expected: PASS.

- [ ] **Step 5: Full check**

  Run: `pnpm lint && pnpm check && pnpm test && pnpm build && pnpm e2e`
  Expected: all pass. Then click the star and the chip of both single categories in `pnpm dev`, at desktop and 390x844.

- [ ] **Step 6: Hand the user the git commands** (branch `feat/experience-single-category`, title `feat: open single-item experience categories directly`).
