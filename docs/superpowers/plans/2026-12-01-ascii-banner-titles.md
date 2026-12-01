# ASCII Banner Titles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Archivo display headlines with block-character ASCII banners rendered at build time. They print row by row as part of the agent session, so the page reads as one linear terminal run.

**Architecture:** `src/lib/blockfont.ts` holds a hand-made pixel font. Each glyph is 8 pixel rows of `#`/`.`, and the renderer packs each pair of pixel rows into one half-block character (`▀ ▄ █`). `AsciiTitle.astro` turns it into static HTML: the heading keeps its real text in an `sr-only` span and has an `aria-hidden` banner with one `<pre>` per word. `session.ts` gets a `print()` effect, and every section is split into ordered `[data-step]`s.

**Tech Stack:** Astro 7, TypeScript strict, vanilla TS client scripts, Tailwind v4 + `global.css`, Vitest, Playwright, Biome.

**Spec:** `docs/superpowers/specs/2026-12-01-ascii-banner-titles-design.md`

## Global Constraints
- The real heading text stays in the DOM as text, and the banner is `aria-hidden="true"`. Each page still has exactly one `h1`.
- Zero JS is required to read anything. Content is only hidden under `.staging`, which only `session.ts` adds, and never under `prefers-reduced-motion`.
- No horizontal overflow at 375px on any page, in either locale.
- Banners use `currentColor` (light and dark themes both work). No glow and no scanlines.
- No new dependencies.
- Archivo is removed completely: `@font-face`, `--font-display`, the preload in `BaseLayout.astro` and `public/fonts/archivo-latin-wdth.woff2`. OG images only use JetBrains Mono (`src/pages/og/[...route].ts:67`), so nothing else needs it.
- Long-form `.prose` and `.prose-plain` stay in Inter.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Only stage files the task touched: `docs/superpowers/plans/2026-11-30-portfolio-site.md` has unrelated user edits.

**Deviation from spec (confirm with user):** the shaded `░` variant for the hero's second line can't be combined with half-block packing. That line uses the same glyphs in `var(--grey)` instead, which is the equivalent of today's outline.

## Review Focus
1. **A very long single word** ("Observability" in the triage-agent title, future titles) on a 375px screen. The banner shrinks to fit its container and the page never scrolls sideways. → e2e overflow test in Task 2.
2. **A title with a character the font lacks** (`C++`, `GPT-4o`, `→`, emoji). The build succeeds and the character renders as a blank cell. Every title that ships today renders with no missing characters. → unit tests in Task 1.
3. **Headings with entities or punctuation from MDX** (`Cost & latency`, `What I'd change`, `TL;DR`). The accessible name is the plain text, not `&amp;` or `&#39;`. → e2e in Task 2.
4. **Reduced motion or a fast scroll past several sections.** Every banner row ends fully visible with no step stuck hidden. → e2e in Task 3.
5. **Spanish titles with accents** ("Sobre mí", "Qué cambiaría", "Página"). Accents render above the letters, and every word in that title has the same height. → unit tests in Task 1.

---

### Task 1: Block font and renderer

**Files:**
- Create: `src/lib/blockfont.ts`
- Test: `tests/unit/blockfont.test.ts`

**Interfaces:**
- Produces:
  - `type Glyph = string[]`: exactly 8 strings of `#`/`.` with equal widths of 1–5 columns. Pixel row 0 holds accents and tildes, row 1 is the gap, rows 2–6 are the 5-row cap height and row 7 is the descender (comma, semicolon, `Q` tail).
  - `const GLYPHS: Record<string, Glyph>` covers `A–Z 0–9 Á É Í Ó Ú Ü Ñ , . ; ' - ! ? ¿ ¡ & /`.
  - `renderBanner(text: string, glyphs: Record<string, Glyph> = GLYPHS): string[][]` returns one entry per whitespace-separated word, and each entry is that word's character rows.
  - `missingChars(text: string, glyphs = GLYPHS): string[]` returns the unique characters in `text` that have no glyph (whitespace ignored).

**Rendering rules (decided here):**
- Normalize with `toLocaleUpperCase('es')` and NFC.
- A missing character falls back to its NFD base letter (accent stripped), and if that is missing too, to a blank 3-column glyph.
- Letters inside a word are joined with 1 blank pixel column, with no trailing column.
- If pixel rows 0–1 are empty for **every** glyph in the whole `text`, drop them for every word. That gives 3 character rows, or 4 when any glyph uses them, so all words in one title always have the same height.
- Pack pixel rows in pairs (top, bottom): `##`→`█`, `#.`→`▀`, `.#`→`▄`, `..`→space.

- [ ] **Step 1: Write the failing tests**

```ts
const T = { A: ['#.', '..', '#.', '.#', '##', '..', '..', '#.'], B: ['..','..','#.','#.','#.','#.','#.','..'] };
it('packs pixel row pairs into half blocks', () => {
  expect(renderBanner('A', T)).toEqual([['▀ ', '▀▄', '▀▀', '▄ ']]);
});
it('drops the accent rows when no glyph in the text uses them', () => {
  expect(renderBanner('B', T)).toEqual([['█ ', '█ ', '▀ ']]);
});
it('keeps one height across words when any glyph has an accent', () => {
  const rows = renderBanner('Sobre mí');
  expect(rows).toHaveLength(2);
  expect(rows.every((w) => w.length === 4)).toBe(true);
});
it('every word row has one width and only block chars', () => { /* renderBanner('Una request, trazada entera') */ });
it('every glyph is 8 rows of equal width using only # and .', () => { /* loop GLYPHS */ });
it('covers the required charset', () => {
  expect(missingChars("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ÁÉÍÓÚÜÑ,.;'-!?¿¡&/")).toEqual([]);
});
it('lowercase and accented input maps to the uppercase glyph', () => {
  expect(renderBanner('á')).toEqual(renderBanner('Á'));
});
it('unknown characters become a blank cell and do not throw', () => {
  expect(missingChars('GPT→4')).toEqual(['→']);
  expect(() => renderBanner('C++ 🚀')).not.toThrow();
});
it('every title that ships renders with no missing chars', () => {
  // ui.ts: keys ending in .title, hero.big1-3, contact.big1-2 (both locales)
  // + every `title:` and `## ` line in src/content/**/*.mdx (read with node:fs + a glob) + '404.'
  // expect(missingChars(all)).toEqual([])
});
```

- [ ] **Step 2: Run them to confirm they fail**
Run: `pnpm test blockfont`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `blockfont.ts`**
Draw the glyphs as a readable 5-row pixel font: most letters 4 columns wide, `M W` 5, `I . , ; ' ! ¡` 1–2. Diacritics sit on row 0, and `Ñ`'s tilde is 3 columns.

- [ ] **Step 4: Run the tests to confirm they pass**
Run: `pnpm test blockfont`. Expected: PASS. Also run `pnpm lint` (clean).

- [ ] **Step 5: Commit**
`git add src/lib/blockfont.ts tests/unit/blockfont.test.ts && git commit -m "feat: block pixel font for ascii banners"`

---

### Task 2: `AsciiTitle` component and swapping every headline

**Files:**
- Create: `src/components/AsciiTitle.astro`
- Modify: `src/components/Hero.astro`, `Footer.astro`, `CaseHeading.astro`, `CaseStudyLayout.astro`, `src/pages/[locale]/index.astro`, `projects/index.astro`, `writing/index.astro`, `writing/[slug].astro`, `about.astro`, `src/pages/404.astro`, `src/styles/global.css`, `src/layouts/BaseLayout.astro`
- Delete: `public/fonts/archivo-latin-wdth.woff2`
- Test: `tests/e2e/pages.spec.ts`

**Interfaces:**
- Consumes: `renderBanner` (Task 1).
- Produces:
  - `AsciiTitle` props: `{ text: string; as?: 'h1' | 'h2' | 'p'; id?: string; lines?: string[]; size: 'hero' | 'page' | 'case'; muted?: number[]; accent?: number[]; decorative?: boolean; class?: string }`.
  - `lines` defaults to `[text]`. `muted` and `accent` are line indices.
  - Markup contract that Task 3 relies on:
    ```html
    <h2 id class="banner s-{size}">
      <span class="sr-only">{text}</span>
      <span class="bn" aria-hidden="true" data-print style="--cols:{max word width across all lines}">
        <span class="ln [muted|accent]">
          <pre class="bw"><span class="r">{row}</span>…</pre>…
        </span>
      </span>
    </h2>
    ```
  - `decorative` puts `aria-hidden="true"` on the root and omits the `sr-only` span (for the hero and footer, which keep their own text).

**CSS (decided values, tune by eye in Step 6):**
- `.banner { container-type: inline-size; margin: 0 }`
- `.bn { display: block; font: 400 min(var(--cell), calc(100cqi / (var(--cols) * 0.6))) / 1 var(--font-mono); letter-spacing: 0 }`, where 0.6 is JetBrains Mono's advance width.
- `.ln { display: block }`
- `.bw { display: inline-block; margin: 0 2ch 0.5em 0; font: inherit; overflow: visible }`
- `.r { display: block; white-space: pre }`
- `.ln.muted { color: var(--grey) }` and `.ln.accent { color: var(--accent) }`
- `--cell` values: `.s-hero: min(2.2vw, 32px)`, `.s-page: min(1.6vw, 24px)`, `.s-case: min(1vw, 14px)`. If JetBrains Mono's block glyphs leave gaps between rows at line-height 1, adjust the line-height until rows join.
- Remove the display-font rules from `.big`, `.sec-head h1/h2`, `.display-h`, `.case-head h1`, `.prose .case-sec h2` and `footer.site .big`. Keep their margins.
- `.sec-head p` and `.case-head .lede` switch to `var(--font-mono)` at 14–15px in `--muted`.
- `.index .t` and `.stat b` switch to `800 … var(--font-mono)`, uppercase, at the same sizes.
- Remove the Archivo `@font-face`, the `--font-display` token, the preload and the woff2 file.

**Where each banner goes:**
- Hero: `lines=[big1,big2,big3]`, `muted=[1]`, `size="hero"`, `decorative`, `as="p"`.
- Section `h2` on the home page: `size="page"`.
- Page `h1` in projects, writing and about: `size="page"`.
- `.case-head h1` (projects and writing): `size="page"`.
- `CaseHeading`: `size="case"`, with `text` taken from `await Astro.slots.render('default')`, tags stripped and `&amp; &#39; &quot; &lt; &gt;` decoded.
- Footer: `lines=[big1,big2]`, `accent=[1]`, `decorative`, `size="hero"`.
- 404: `as="h1"`, `text="404."`, `size="hero"`.

- [ ] **Step 1: Write the failing e2e tests**
```ts
for (const path of ['/en/', '/es/', '/es/about/', '/en/projects/agent-sample/', '/es/projects/rag-evals/', '/fr/'])
  test(`${path} has no horizontal overflow at 375px`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
test('banner headings expose plain text names', async ({ page }) => {
  await page.goto('/en/projects/rag-evals/');
  for (const name of ['Cost & latency', 'TL;DR', "What I'd change"])
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.locator('.banner .bn').first()).toHaveAttribute('aria-hidden', 'true');
});
test('archivo is gone', async ({ page }) => {
  await page.goto('/en/');
  expect(await page.locator('link[href*="archivo"]').count()).toBe(0);
});
```
- [ ] **Step 2: Run them to confirm the new ones fail**
Run: `pnpm build && pnpm e2e pages`. Expected: the overflow test fails on the long case title, and the Archivo test fails.
- [ ] **Step 3: Create `AsciiTitle.astro`**
- [ ] **Step 4: Swap every headline listed above and update `global.css` and `BaseLayout.astro`, then delete the woff2**
- [ ] **Step 5: Run every check**
Run: `pnpm test && pnpm check && pnpm lint && pnpm build && pnpm e2e`. Expected: all pass, including the existing `h1` count and the Evals/Trade-offs tests.
- [ ] **Step 6: Check by eye**
Open the dev server (`.claude/launch.json` with `pnpm dev`, port 4321) in the browser pane on /en/ and /es/ at 1440px and 375px, in dark and light themes. Banner presence should be close to the old headlines and rows should join with no gaps. Tune the `--cell` values and the line-height.
- [ ] **Step 7: Commit**
Stage only the files listed above, then commit with `"feat: ascii banner headlines, drop archivo"`.

---

### Task 3: Linear printing in the session

**Files:**
- Modify: `src/scripts/session.ts`, `src/styles/global.css`, `src/pages/[locale]/index.astro`, `projects/index.astro`, `writing/index.astro`, `about.astro`, `src/components/CaseStudyLayout.astro`, `writing/[slug].astro`, `Footer.astro`, `ProjectIndex.astro`, `StatRow.astro`
- Test: `tests/e2e/pages.spec.ts`

**Interfaces:**
- Consumes: the `[data-print] > .ln > pre.bw > span.r` markup from Task 2.
- Produces: `export async function print(el: HTMLElement): Promise<void>` in `session.ts`. It reveals one line (`.ln`) at a time, top to bottom. Within a line it adds `.on` to row *i* of every `pre.bw` at once and waits 45 ms per row.

**Sequencing rules:**
- `play()` runs, for each step: `.shown` → fire the node → `type` → `spin` → `print` for every `[data-print]` in the step → bars → tokens → a 260 ms pause (unchanged).
- CSS: `.staging [data-print] .r:not(.on) { visibility: hidden }`.
- Split every `sec-head` into separate steps: `<div data-step>label + banner</div>` then `<p data-step>lede</p>`.
- Content follows as its own steps and must never be nested inside another `[data-step]`:
  - `ProjectIndex` puts `data-step` on each `li`, and the empty-state `p` is a step too.
  - The home trace section: `.case` is one step and `StatRow` is one step.
  - `case-head`: label + h1 is one step, the lede is one step and meta + notice is one step.
  - `writing/[slug]`: same split as `case-head`.
  - The about page: each block after the head.
  - Footer: the banner is one step and `.row2` is one step.
- Hero: in `init()`, after adding `.staging`, call `print()` on `[data-hero] [data-print]` right away (no observer).

- [ ] **Step 1: Write the failing e2e tests**
```ts
test('the banner prints after its tool call, row by row', async ({ page }) => {
  await page.goto('/en/');
  await page.locator('#work').scrollIntoViewIfNeeded();
  await expect(page.locator('#work .tool')).toBeVisible();
  await expect(page.locator('#work .bn .r').first()).toBeHidden();
  await expect(page.locator('#work .bn .r').last()).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#work .index li').last()).toBeVisible({ timeout: 10_000 });
});
// extend the existing reduced-motion test:
//   every '.bn .r' on /en/ and /en/projects/rag-evals/ is visible right after load
```
- [ ] **Step 2: Run them to confirm they fail**
Run: `pnpm build && pnpm e2e pages`. Expected: the print test fails because the first row is visible as soon as the step is shown.
- [ ] **Step 3: Implement `print()`, the step splits and the hero print**
- [ ] **Step 4: Run every check**
Run: `pnpm test && pnpm check && pnpm lint && pnpm build && pnpm e2e`. Expected: all pass.
- [ ] **Step 5: Check by eye**
In the browser pane, scroll through /es/ and a case study and confirm the order prompt → tool → banner rows → lede → rows has no jumps. Reload with reduced motion emulated and confirm everything is visible at once.
- [ ] **Step 6: Commit**
Stage only the files listed above, then commit with `"feat: print banners row by row as session output"`.
