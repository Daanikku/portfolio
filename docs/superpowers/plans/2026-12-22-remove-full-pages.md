# Remove Full Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The about, projects and project URLs hold only the text their windows load, and open that window when WebGL2 works.

**Architecture:** A new `TextLayout` replaces `BaseLayout` on those pages. Each page computes its URL → hash map at build time with a pure function in `route.ts`; an inline head script looks the hash up and replaces the URL before paint. The reader keeps fetching the same URLs.

**Tech Stack:** Astro 7, TypeScript, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-remove-full-pages-design.md`

## Global Constraints

- **No git or `gh` commands** (`CLAUDE.md`): there are no commit steps. At the end, give the user the commands.
- Both locales, UI strings in `src/i18n/ui.ts`. Pages must read without JavaScript.
- three.js stays lazy-loaded. Biome style: 2 spaces, single quotes, 100 columns.
- Windows keep their look, except that experience and skills show only their own section.
- Before deleting a component, style or string, `grep` that nothing else uses it.

## Review Focus

1. The scene fails after WebGL2 was found: the visitor lands on the text, with no loop (Task 2).
2. `?tool=constructor` or an unknown tool or anchor: the page's own window, never a broken hash (Tasks 1, 2).
3. Browser Back after a redirect: returns to where the visitor was, not to the text URL (Task 2).
4. `sessionStorage` blocked: no automatic bounce from the home, so no loop (Task 2).
5. Experience opened twice in a row: the cached document, whose ids are already prefixed, still gives its section (Task 3).

---

### Task 1: URL → window map

**Files:** Modify `src/scripts/constellation/route.ts`; Test `tests/unit/constellation-route.test.ts`

**Produces:**
- `type WindowMap = { to: string; anchors?: Record<string, string>; tools?: Record<string, string> }`
- `windowMap(page: 'about' | 'projects' | { project: string }, base: string, tools: readonly { id: string; label: string }[]): WindowMap`
- `textUrlFor(r: Route, hrefs: Record<SectionId, string>, base: string, projects: readonly string[]): string | null`: `pageFor`'s URL with its anchor; for the rest the section's href if it starts with `/`; otherwise null.

- [ ] **Step 1: Write the failing tests**

```ts
describe('windowMap', () => {
  const tools = [{ id: 'cs', label: 'c#' }];
  it('sends each text page to its window', () => {
    expect(windowMap('about', '/en/', tools)).toEqual({
      to: '/en/#about',
      anchors: { '#experience': '/en/#experience', '#stack': '/en/#stack' },
    });
    expect(windowMap('projects', '/en/', tools)).toEqual({
      to: '/en/#projects',
      tools: { cs: '/en/#stack/c%23' },
    });
    expect(windowMap({ project: 'heim' }, '/es/', tools)).toEqual({ to: '/es/#projects/heim' });
  });
});

describe('textUrlFor', () => {
  const at = (r: Route) => textUrlFor(r, HREFS, '/en/', PROJECTS);
  it('gives the text behind a route', () => {
    expect(at({ sec: 'about', sys: 'my profile' })).toBe('/en/about/');
    expect(at({ sec: 'experience' })).toBe('/en/about/#experience');
    expect(at({ sec: 'stack', sys: 'python' })).toBe('/en/about/#stack');
    expect(at({ sec: 'projects', sys: 'heim' })).toBe('/en/projects/heim/');
    expect(at({ sec: 'contact' })).toBeNull();
  });
});
```

- [ ] **Step 2:** `pnpm vitest run tests/unit/constellation-route.test.ts` → FAIL, functions not exported.
- [ ] **Step 3:** Implement both with `toHash` and `pageFor`.
- [ ] **Step 4:** Same command → PASS.

### Task 2: Text pages that open their window

**Files:**
- Create: `src/layouts/TextLayout.astro`
- Modify: `src/pages/[locale]/about.astro`, `src/pages/[locale]/projects/index.astro`, `src/components/CaseStudyLayout.astro`, `src/components/ProjectIndex.astro`, `src/scripts/constellation/index.ts`, `src/scripts/tool-filter.ts`, `src/styles/global.css`, `src/i18n/ui.ts`
- Delete: `src/scripts/peek.ts`
- Test: create `tests/e2e/text-pages.spec.ts`; modify `pages.spec.ts`, `stack.spec.ts`, `dock.spec.ts`, `hero.spec.ts`

**Consumes:** Task 1's functions. **Produces:** `TextLayout` props `{ title: string; description: string; locale: Locale; map: WindowMap }`; `<section id="stack">` and `<section id="experience">` in the about page; the `sessionStorage` key `no-gl` (value `1`).

- [ ] **Step 1: Write `text-pages.spec.ts`**

  - With WebGL, for each row, `goto(url)` ends at the hash with `dialog[data-reader]` visible:
    `/en/about/` → `/en/#about`; `/en/about/#experience` → `/en/#experience`; `/en/about/#stack` → `/en/#stack`; `/en/projects/` → `/en/#projects`; `/en/projects/?tool=llms` → `/en/#stack/llms`; `/es/projects/heim/` → `/es/#projects/heim`; `/en/projects/?tool=constructor` → `/en/#projects`.
  - Back: visit `/fr/` (the 404), then `/en/projects/`; once the window is open, `history.length` is one more than on the 404 plus the entries the home itself adds when `/en/#projects` is visited directly from the 404 (measure both and compare for equality).
  - No WebGL (`getContext` returns null for `webgl2` through `addInitScript`): `/en/about/` stays, `main h1` is visible, and there is no `header.bar`, `[data-dock]` or `footer.site`. `goto('/en/#projects/heim')` ends at `/en/projects/heim/`.
  - Scene failure (`page.route` aborts the script whose URL contains `scene`): `/en/projects/heim/` ends back at `/en/projects/heim/` with its text visible, and is still there 1 s later.
  - The same with `sessionStorage.setItem` throwing: it ends on `/en/` with `html.no-gl`, and is still there 1 s later.
  - Without JavaScript: `/es/projects/heim/` shows its `h1`, its prose and a link to `/es/`.
  - `meta[name=robots]` is `noindex` on a text page.

- [ ] **Step 2:** `pnpm e2e tests/e2e/text-pages.spec.ts --project chromium` → FAIL.
- [ ] **Step 3: Create `TextLayout.astro`.** Same charset, viewport, icons, font preloads, theme colour, analytics and the two stylesheets as `BaseLayout`; `noindex`; no canonical, hreflang or OG tags. Body: a link home (new string `text.home`: `← home` / `← inicio`) and `<main id="main">`. The inline script goes before the stylesheets, takes `map` through `define:vars`, and:
  1. stops if `sessionStorage['no-gl']` is set (a read that throws counts as unset);
  2. stops unless a canvas gives a `webgl2` context;
  3. picks `tools[?tool]`, then `anchors[location.hash]`, then `to`, with `Object.hasOwn` for both lookups;
  4. calls `location.replace`.
- [ ] **Step 4: Strip the pages.** Remove `SessionStep`, `data-session`, `data-step` and `PersonJsonLd`; titles become a plain `<h1>` that keeps the classes the porthole hides (`.case-head h1`, `.sec-head h1.repeat`). In about: bio, contact links, then the two sections, stacked, without the `01`/`02` numbers; "where I used it" stays in `#stack`. `CaseHeading` keeps its banner, because the windows show it, and loses `data-session`.
- [ ] **Step 5: Remove what only worked on the full pages:** the `?tool=` filter bar with `applyQuery`, `hoverOpen` with `data-hover-open`, and the peek card with `peek.ts`; then their styles and strings.
- [ ] **Step 6: `fail()` in `index.ts`.** Keep what it does, then store `no-gl`. Only if storing worked, and `parseHash(location.hash)` gives a route whose `textUrlFor` is not null, `location.replace` to it.
- [ ] **Step 7: Adapt the old tests.** Tests of a text page's content set the `no-gl` key with `addInitScript`. Delete those for the banner printing, session steps, header, dock, footer, language switch, filter bar and hover on these pages; move banner checks that still matter to `/fr/`. Keep the overflow, figures, untranslated notice, experience kinds and no-JavaScript tests.
- [ ] **Step 8:** `pnpm check && pnpm e2e --project chromium` → PASS, except tests of the window's full-page link or anchors, which Task 3 owns.

### Task 3: Windows without the full page

**Files:** Modify `src/components/ReaderWindow.astro`, `src/scripts/constellation/reader.ts`, `src/scripts/constellation/scene.ts`, `src/i18n/ui.ts`, `src/styles/global.css`; Test `tests/unit/constellation-reader.test.ts`, `tests/e2e/hero.spec.ts`

**Consumes:** the about page's sections from Task 2. **Produces:** `ReaderView` without `href`; `portK(scrollTop: number, closeAt = 200)`.

- [ ] **Step 1: Change the tests.** Unit: `portK(0)` is 0, `portK(100)` 0.5, `portK(1200)` 1. E2E:
  - the dialog has no `[data-reader-page]`;
  - `#experience` shows `#r-experience` and not `#r-stack`, the bio or an `h1`; it opens with `scrollTop` 0, and so does a second opening; `#stack` is the mirror case;
  - with `/en/projects/` aborted by `page.route`, the window shows the error text and no link.
- [ ] **Step 2:** `pnpm vitest run tests/unit/constellation-reader.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Remove `pageLink`, `href`, `reader.page` and its style. `extract(doc, anchor?)` returns the element with id `anchor` or `r-<anchor>`, or `<main>`'s children without an anchor; it no longer strips `.user`, `.tool` or `data-session`. Drop `start` and the anchor scroll. Hide the section's own `h2` in the porthole window like the other repeated titles. `reader.error`: `This could not load. Check your connection and try again.` / `No se pudo cargar. Revisa tu conexión e inténtalo de nuevo.`
- [ ] **Step 4:** `pnpm test && pnpm e2e tests/e2e/hero.spec.ts --project chromium` → PASS.

### Task 4: The dock travels

**Files:** Modify `src/components/PromptDock.astro`, `src/scripts/prompt-dock.ts`; Test `tests/e2e/dock.spec.ts`

**Produces:** `Cmd.route?: string`, a full path with its hash, on `/work`, `/about` and each project.

- [ ] **Step 1: Change the tests.** On `/en/` and `/es/`, `/about` + Enter ends at `/<locale>/#about` with the window open and without a page load (a `window` flag survives, as in the `/graph` test); `/crispness-model` ends at `#projects/crispness-model`. Without WebGL2, `/about` ends at `/en/about/`.
- [ ] **Step 2:** `pnpm e2e tests/e2e/dock.spec.ts --project chromium` → FAIL.
- [ ] **Step 3:** `run` uses `route` when `window.WebGL2RenderingContext` exists and `<html>` lacks `no-gl`; otherwise `href`. The reply names the address it goes to. Blur the input, so the window takes the focus.
- [ ] **Step 4:** Same command → PASS.

### Task 5: SEO leftovers and docs

**Files:**
- Modify: `astro.config.mjs`, `package.json`, `pnpm-lock.yaml`, `src/pages/robots.txt.ts`, `src/pages/og/[...route].ts`, `src/layouts/BaseLayout.astro`, `CLAUDE.md`, `tests/e2e/seo.spec.ts`, `tests/e2e/pages.spec.ts`
- Delete: `src/lib/seo.ts`, `tests/unit/seo.test.ts`

- [ ] **Step 1: Change `seo.spec.ts`.** Keep the home's OG image, meta, JSON-LD and canonical tests, and "draft case study is not built". Add: `/sitemap-index.xml` and `/og/en/about.png` give 404, and `robots.txt` has no `Sitemap:` line. Delete the per-page and sitemap tests here and in `pages.spec.ts`.
- [ ] **Step 2:** `pnpm e2e --project seo` → FAIL on the new assertions.
- [ ] **Step 3: Implement.** `pnpm remove @astrojs/sitemap`; the OG route keeps one image per locale; `BaseLayout` uses `/og/<locale>.png` and loses the props nothing passes any more.
- [ ] **Step 4: Update `CLAUDE.md`:** routing, drafts, SEO, the reader window, events, tool filter and the header/dock links, as they now work.
- [ ] **Step 5: Sweep.** `grep` for unused strings, styles and components left by Tasks 2 to 4, and remove them.
- [ ] **Step 6:** `pnpm lint && pnpm check && pnpm test && pnpm build && pnpm e2e` → all PASS.
- [ ] **Step 7: Look at it** in the browser: experience, skills, projects and one case study as windows, on a wide screen and a phone; and one text page with the `no-gl` key set.
