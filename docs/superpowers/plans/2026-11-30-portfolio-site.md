# Portfolio Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy the bilingual (EN/ES), terminal-style Astro portfolio for an AI engineer focused on LLMs, agents and RAG. It needs a case-study structure that forces evidence (evals, cost, trade-offs).

**Architecture:** Static Astro site. Content lives in MDX content collections with Zod schemas: one file per locale, linked by filename (`translationKey`). Native Astro i18n routing serves `/en/` and `/es/`, with `/` redirecting to `/en/`. Client JS is vanilla TS only, with no framework. It covers the no-flash theme script, the hero agent-graph canvas, the prompt/tool-call staging, the index trace-peek and the prompt dock. All of it is progressive enhancement (see `docs/mockups/DECISION.md`). The site deploys to Vercel Hobby (`*.vercel.app`).

**Tech Stack:** Node 24, pnpm, Astro (latest stable via `create astro`), TypeScript strict, `@astrojs/mdx`, `@astrojs/sitemap`, Tailwind CSS v4 (`@tailwindcss/vite`), Biome, Vitest, Playwright, `astro-og-canvas`, Lighthouse CI, `@vercel/analytics`.

**Spec:** `docs/superpowers/specs/2026-11-30-portfolio-design.md`

**Scope note:** This plan covers the website only. These content tasks from the spec are the user's work and are **not** in this plan: upgrading repos, eval harnesses, writing real case studies, and the Phase 2 "Ask my portfolio" assistant. The site ships with clearly marked sample content (`draft: true`) that the user replaces.

## Global Constraints
- Locales are exactly `en` (default) and `es`. Every route is prefixed (`/en/...`, `/es/...`).
- WCAG AA contrast in both themes. Honor `prefers-reduced-motion`: no typing, no cursor blink, no transitions, and the canvas draws one static frame.
- Dark theme is the default. The background is near-black, not `#000`. There is exactly one accent color. Token values come from `docs/mockups/DECISION.md`.
- Fonts:
  - Archivo variable (expanded, 800–900, uppercase) for display only: hero manifesto, H2s, index titles, big stats, closing line.
  - JetBrains Mono, lowercase, for UI, prompts and tables.
  - Inter for long-form text.
  - All three are self-hosted, latin subset, used axes only.
- Zero client JS is required to read any page. JS only enhances: hero canvas, prompt/tool-call staging, index trace-peek, prompt dock, theme toggle. Without JS all content is visible, the hero shows a static dot grid, and the dock is hidden.
- Lighthouse ≥ 95 in performance, accessibility, best practices and SEO, on home and one case study.
- Analytics must not use cookies. No consent banner.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. **A project that exists in only one locale.** Visiting the missing locale's URL shows the available-language version with a "not yet translated" notice. It does not 404, and the language switcher never links to a 404. Test in Task 4 and Task 5.
2. **Draft/sample content.** Entries with `draft: true` never appear in production lists, pages or `sitemap-*.xml`. Test in Task 4 and Task 7.
3. **JS disabled.** Every page renders and every nav link works. The prompt dock is hidden when JS is off, and every section's prompt and content are visible. Test in Tasks 5 and 6.
4. **Mobile 375px with long titles and wide code blocks.** The page body has no horizontal overflow; code blocks scroll inside themselves. Test in Task 5.
5. **Unknown locale or path (`/fr/`, `/en/nope`).** Serves the styled 404 with links to both home pages. Test in Task 5.

---

### Task 1: Visual direction mockups (user gate) — DONE (`371e8de`)

**Files:**
- Created: `docs/mockups/{a-agent-session,b-agent-trace,c-crt,d-session-trace,e-trace-session,index}.html`, `docs/mockups/DECISION.md`

**Interfaces:**
- Produces: `docs/mockups/DECISION.md`, the source of truth for every visual decision in Tasks 5–7. It holds the dark and light token tables (`--bg`, `--surface`, `--surface-2`, `--term`, `--fg`, `--muted`, `--dim`, `--border`, `--grey`, `--accent`, `--accent-fill`, `--on-accent`, `--bad`), the three fonts, the motion rules, and the spec deviations.
- Reference implementation: `docs/mockups/e-trace-session.html`. Port its markup, CSS and vanilla JS into Astro components; don't redesign.

- [x] **Step 1:** Built five mockups after the user widened the brief (dynamic, very visual, agentic-terminal, unique): A agent session, B agent trace, C CRT channels, D (A+B mix), E (B base + A details).
- [x] **Step 2:** Contrast checked by script; every text token passes AA in both themes (worst case 4.8:1).
- [x] **Step 3:** User picked **E with the lime accent**. Recorded in `DECISION.md`.
- [x] **Step 4: Commit** `docs: visual direction mockups and decision`

**What E is (summary of `DECISION.md`):**
- Neutral near-black (`#0d0e0c`), bone text and a lime accent (`#c8f051`). In the light theme the accent text is olive (`#4b6b00`); lime is only a fill.
- The hero is a full-screen canvas: an ASCII field with a live, draggable agent graph, a giant "AGENTS, TOOLS, EVALS." manifesto, and a streaming span log.
- Every section opens with a typed `> prompt` and a tool call (`Glob`, `Bash`) that lights the matching graph node.
- Projects are an index list with a trace-peek on hover.
- The case study has a terminal eval run, a trace waterfall, a config diff for the trade-off, and big stats.
- A fixed prompt dock with slash commands and a token/cost/context status bar.
- Fonts: Archivo (display), JetBrains Mono (lowercase UI), Inter (prose).

### Task 2: Scaffold and tooling — DONE

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json` (extends `astro/tsconfigs/strict`), `biome.json`, `vitest.config.ts`, `playwright.config.ts`, `src/pages/index.astro` (temporary), `tests/e2e/smoke.spec.ts`, `.gitignore`, `.nvmrc` (`24`)

**Interfaces:**
- Produces these scripts: `dev`, `build`, `preview`, `check` (`astro check`), `lint` (`biome check .`), `test` (`vitest run`), `e2e` (`playwright test`, webServer = `pnpm build && pnpm preview` on port 4321).

- [x] **Step 1:** Run `pnpm create astro@latest . --template minimal --typescript strict --no-install --no-git`, then `pnpm add @astrojs/mdx @astrojs/sitemap tailwindcss @tailwindcss/vite` and `pnpm add -D @biomejs/biome vitest @playwright/test`.
- [x] **Step 2: Write the failing smoke test** in `tests/e2e/smoke.spec.ts`: `test('home responds', ...)` goes to `/` and expects status `< 400`.
- [x] **Step 3:** Run `pnpm exec playwright install chromium && pnpm e2e`. Expected: FAIL, because the scripts or config don't exist yet.
- [x] **Step 4:** Wire up the config. Register Tailwind through `vite.plugins`. Set `site` to `https://PLACEHOLDER.vercel.app` (the user replaces it in Task 8).
- [x] **Step 5:** Run `pnpm lint && pnpm check && pnpm e2e`. Expected: all pass.
- [x] **Step 6: Commit** `chore: scaffold astro project with tooling`

**Implementation notes:**
- The scaffold was generated in `/tmp` and copied in, because the repo directory was not empty.
- `@astrojs/check` and `typescript` are devDependencies (needed by `pnpm check`). TypeScript is pinned to `^6`, because `@astrojs/check` 0.9.x does not support TS 7 yet.
- Astro 7 `preview` detaches into the background in non-TTY runs. The Playwright webServer passes `--ignore-lock` so it stays in the foreground.
- Biome ignores `docs`, `.superpowers` and `.claude`. Formatting uses 2 spaces and single quotes.

### Task 3: i18n core — DONE

**Files:**
- Create: `src/i18n/index.ts`, `src/i18n/ui.ts`, `tests/unit/i18n.test.ts`
- Modify: `astro.config.mjs` (`i18n: { locales: ['en','es'], defaultLocale: 'en', routing: { prefixDefaultLocale: true, redirectToDefaultLocale: true } }`)

**Interfaces:**
- Produces from `src/i18n/index.ts`:
  - `type Locale = 'en' | 'es'`, `locales: readonly Locale[]`, `defaultLocale: Locale`
  - `isLocale(x: string): x is Locale`
  - `t(locale: Locale, key: UIKey): string`, where `UIKey = keyof typeof ui.en`
  - `localizePath(path: string, locale: Locale): string`
  - `switchLocalePath(pathname: string, target: Locale): string`

- [x] **Step 1: Write failing tests** in `tests/unit/i18n.test.ts`:
  - `t('es','nav.projects') === 'Proyectos'`
  - `t('en','nav.projects') === 'Projects'`
  - a key missing from `es` falls back to the `en` string (use a test-only key or cast)
  - `localizePath('/projects','es') === '/es/projects/'`
  - `switchLocalePath('/en/projects/rag-evals/','es') === '/es/projects/rag-evals/'`
  - `switchLocalePath('/en/','es') === '/es/'`
  - `isLocale('fr') === false`
- [x] **Step 2:** Run `pnpm test`. Expected: FAIL (module not found).
- [x] **Step 3:** Implement. `ui.ts` holds the `en` and `es` dictionaries (`nav.*`, `cta.*`, `case.*` section headings, `notice.untranslated`, `404.*`). `es` is typed `Partial<typeof en>`.
- [x] **Step 4:** Run `pnpm test`. Expected: PASS.
- [x] **Step 5: Commit** `feat: i18n routing and ui dictionaries`

### Task 4: Content collections — DONE

**Files:**
- Create: `src/content.config.ts`, `src/lib/{schemas,localize,content}.ts`, `tests/unit/content.test.ts`
- Create sample entries: `src/content/projects/{en,es}/rag-evals.mdx` (`draft: true`), `src/content/projects/en/agent-sample.mdx` (EN only, `draft: true`), `src/content/writing/en/hello.mdx` (`draft: true`)

**Interfaces:**
- Consumes: `Locale` from Task 3.
- Produces:
  - Collection `projects` with schema fields: `title: string`, `summary: string` (≤160 chars), `date: date`, `featured: boolean` (default false), `order: number` (default 99), `metric: {label: string, value: string}` (required when `featured`, enforced via `.refine`), `stack: string[]`, `links: {repo?: url, demo?: url, post?: url}`, `draft: boolean` (default false), `trace?: {label: string, ms: string, spans: [startPct: number, widthPct: number, llm: boolean][]}` (optional; feeds the index trace-peek, and rows without it show no peek). Entry id is `<locale>/<translationKey>`.
  - Collection `writing` with schema fields: `title`, `summary`, `date`, `tags: string[]`, `draft`.
  - From `src/lib/content.ts`:
    - `getProjects(locale: Locale, opts?: { featured?: boolean; includeDrafts?: boolean }): Promise<LocalizedEntry<'projects'>[]>`. Sorted by `order`, then by `date` descending. Drafts are excluded unless `includeDrafts` or `import.meta.env.DEV`. Fallback: a key missing in `locale` returns the other locale's entry with `isFallback: true`.
    - `getWriting(locale, opts?)`: same contract.
    - `type LocalizedEntry<C> = { entry: CollectionEntry<C>; key: string; locale: Locale; isFallback: boolean }`
  - The pure helpers are exported for unit tests: `selectLocalized(entries, locale, includeDrafts)` and `projectSchema`.

- [x] **Step 1: Write failing tests** against the pure helpers:
  - the EN-only key under `es` returns `isFallback: true, locale: 'en'`
  - a draft entry is excluded when `includeDrafts=false`
  - `projectSchema.safeParse({...featured: true, no metric})` fails
  - the sort order puts `order:1` before `order:2`
- [x] **Step 2:** Run `pnpm test`. Expected: FAIL.
- [x] **Step 3:** Implement the schemas, helpers and sample MDX. The sample case study uses every section heading from the spec template, in this order: TL;DR, Problem, Architecture, Evals, Cost & latency, Trade-offs, What I'd change, Links. Add `<!-- SAMPLE: replace -->` at the top of each sample file.
- [x] **Step 4:** Run `pnpm test && pnpm check`. Expected: PASS.
- [x] **Step 5: Commit** `feat: typed content collections with locale fallback`

**Implementation notes:**
- The pure parts live outside `astro:content` so Vitest can import them: `projectSchema` and `writingSchema` in `src/lib/schemas.ts`, `selectLocalized` in `src/lib/localize.ts`. `src/lib/content.ts` re-exports both.
- Drafts are dropped before the fallback, so a draft `es` translation falls back to the published `en` entry.
- Draft visibility: `opts.includeDrafts`, else `import.meta.env.DEV`, else `PUBLIC_INCLUDE_DRAFTS === 'true'` (ready for Task 5).
- MDX does not support HTML comments, so the sample marker is `{/* SAMPLE: replace */}`.
- `rag-evals` is featured (metric + trace); `agent-sample` is EN only and not featured.

### Task 5: Design tokens, layout and pages

**Files:**
- Create:
  - `src/styles/global.css` (Tailwind import, `@theme` tokens from `DECISION.md`, `[data-theme=light]` overrides, `@font-face` for the three self-hosted fonts, reduced-motion rules)
  - `public/fonts/` (Archivo variable, JetBrains Mono, Inter: woff2, latin subset)
  - `src/layouts/BaseLayout.astro`
  - `src/components/{Header,Footer,LangSwitch,ThemeToggle,UntranslatedNotice,CaseStudyLayout}.astro`
  - `src/components/Hero.astro` (manifesto, kicker, h1, CTAs) + `src/components/AgentGraph.astro` (canvas island and span log; logic in `src/scripts/agent-graph.ts`)
  - `src/components/SessionStep.astro` (a `> prompt` line plus an optional tool call; staging in `src/scripts/session.ts`)
  - `src/components/ProjectIndex.astro` (index list with hover trace-peek)
  - `src/components/{EvalRun,TraceWaterfall,ConfigDiff,StatRow}.astro` (case-study blocks, usable from MDX)
  - `src/pages/[locale]/{index,about}.astro`, `src/pages/[locale]/projects/{index,[slug]}.astro`, `src/pages/[locale]/writing/{index,[slug]}.astro`, `src/pages/404.astro`
  - `public/cv/{cv-en,cv-es}.pdf` (placeholder PDFs; the user replaces them)
  - `tests/e2e/pages.spec.ts`
- Delete: the temporary `src/pages/index.astro`. The root redirect comes from i18n config.

**Interfaces:**
- Consumes: `t`, `switchLocalePath`, `localizePath` (Task 3); `getProjects` and `getWriting` (Task 4).
- Produces: `BaseLayout` props `{ title: string; description: string; locale: Locale; ogImage?: string; alternates?: Partial<Record<Locale,string>> }`. It renders `<html lang>`, the title and meta tags, `<link rel="alternate" hreflang>` for both locales plus `x-default`, a skip link, and an inline no-flash theme script that reads `localStorage.theme` and falls back to dark.
- `getStaticPaths` in `[slug]` emits every key for **both** locales, using the fallback from Task 4.
- Produces these component props:
  - `SessionStep`: `{ prompt: string; tool?: { name: string; args: string; result: string }; node?: AgentNodeId }`. When `node` is set, revealing the step lights that node in `AgentGraph` through a `CustomEvent('agent:fire', { detail: node })` on `document`.
  - `AgentNodeId = 'user'|'planner'|'retriever'|'tools'|'memory'|'llm'|'evals'|'answer'`.
  - `EvalRun`: `{ suite: string; n: number; baseline: string; bars: {label,value}[]; rows: {metric,baseline,v2,delta,good:boolean}[] }`.
  - `TraceWaterfall`: `{ title: string; totalMs: number; spans: {name, depth:1|2|3, startPct, widthPct, ms, kind:'run'|'llm'|'tool'}[] }`.
  - `ConfigDiff`: `{ file: string; lines: {op:' '|'-'|'+', text}[] }`.
- Behaviour, ported from `e-trace-session.html`:
  - The canvas animates only while the hero is visible (IntersectionObserver).
  - Below 960px the graph is dimmed, with no labels and no dragging.
  - Under reduced motion, steps render complete at once and the canvas draws one frame.
  - Without JS, the canvas is hidden behind a CSS dot-grid fallback.

- [ ] **Step 1: Write failing e2e tests** in `tests/e2e/pages.spec.ts`. Run them against the preview with `PUBLIC_INCLUDE_DRAFTS=true`, so the samples render; set it on the Playwright webServer env and have `getProjects` read it.
  - `/` redirects to `/en/`.
  - `/en/` and `/es/` each have an `h1`, ≥1 project row in the index list, and a CV link with `href` `/cv/cv-en.pdf` or `/cv/cv-es.pdf` respectively.
  - With `javaScriptEnabled: false` on `/en/`: the `h1`, every section's prompt line, and the project rows are visible, and `canvas` is not visible.
  - With `reducedMotion: 'reduce'` on `/en/`: right after load, every `[data-step]` is visible and its prompt text is complete (no typing).
  - `/es/projects/agent-sample/` returns 200 and shows the `notice.untranslated` text.
  - The `LangSwitch` link on `/en/projects/agent-sample/` points to `/es/projects/agent-sample/`.
  - `/en/projects/rag-evals/` contains headings for "Evals" and "Trade-offs".
  - `/fr/` and `/en/nope` show the 404 page with links to `/en/` and `/es/`.
  - At a 375×812 viewport on the case study page, `document.documentElement.scrollWidth <= 375`.
  - The theme toggle switches `data-theme` and the choice survives a reload.
- [ ] **Step 2:** Run `pnpm e2e`. Expected: FAIL.
- [ ] **Step 3:** Implement the layout, components and pages. Port them from `docs/mockups/e-trace-session.html`, and take the styling from `DECISION.md`:
  - Every home section and every case-study section opens with a `SessionStep`.
  - The caret blinks only while a prompt is typing. It is off under reduced motion.
  - The home case-study teaser and the full case-study page use `EvalRun`, `TraceWaterfall` and `ConfigDiff`. The sample `rag-evals.mdx` uses them too.
  - `pre` gets `overflow-x: auto`.
  - Prose uses Inter with `max-width: 70ch`.
  - Display type uses Archivo only where `DECISION.md` lists it.
  - Fonts are preloaded (`<link rel="preload" as="font">`) for Archivo and JetBrains Mono.
- [ ] **Step 4:** Run `pnpm e2e && pnpm check && pnpm lint`. Expected: PASS.
- [ ] **Step 5:** Visually check `/en/`, a case study and `/es/about/` in the browser pane: dark, light, and 375px wide.
- [ ] **Step 6: Commit** `feat: terminal design system, layouts and pages`

### Task 6: Prompt dock (replaces the ⌘K palette)

Per `DECISION.md`, the command palette is a fixed prompt dock at the bottom of every page, like the one in `e-trace-session.html`. It has a slash-command input, a suggestion list and a status bar (tokens, cost, context).

**Files:**
- Create: `src/components/PromptDock.astro` (markup, `hidden` until the script runs), `src/scripts/prompt-dock.ts` (vanilla TS), `tests/e2e/dock.spec.ts`
- Modify: `src/layouts/BaseLayout.astro` (include the dock, and add bottom padding to `main` so the dock never covers content)

**Interfaces:**
- Consumes: `localizePath`, `t`, and the project list (passed as a JSON data attribute built at render time); `agent:fire` events (Task 5).
- Produces these commands: `/help`, `/home`, `/work`, `/<project-slug>`, `/writing`, `/about`, `/cv`, `/lang`, `/theme`, `/email` (copies the address), `/graph` (scrolls to top and fires every node).
  - Free text that matches no command gets the localized "Ask my portfolio ships in phase 2" reply.
  - The status bar counts tokens from the span log and revealed steps. It is decorative and `aria-hidden`.

- [ ] **Step 1: Write failing tests:**
  - `Control+K` (and `Meta+K`) focuses the dock input.
  - Typing `/` opens a `role="listbox"` of commands. ArrowDown moves `aria-activedescendant`, and Enter on the active option runs it.
  - Typing `/about` + Enter navigates to `/en/about/`. On `/es/` it goes to `/es/about/`.
  - Free text + Enter writes the phase-2 reply into the `aria-live="polite"` region.
  - `Escape` closes the listbox, then blurs the input.
  - With `javaScriptEnabled: false`, the dock is not visible and the header nav links still work.
  - At 375×812, the dock does not cover the last line of the footer once scrolled to the bottom.
- [ ] **Step 2:** Run `pnpm e2e tests/e2e/dock.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement it as a `<form>` plus a combobox pattern (`role="combobox"`, `aria-controls`, `aria-expanded`). Filter by prefix and substring. No framework.
- [ ] **Step 4:** Run `pnpm e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: prompt dock with slash commands`

### Task 7: SEO, OG images, analytics

**Files:**
- Create: `src/pages/og/[...route].ts` (`astro-og-canvas`, one PNG per page and locale, using the tokens' colors and mono font), `src/components/PersonJsonLd.astro`, `public/robots.txt`, `tests/e2e/seo.spec.ts`
- Modify:
  - `astro.config.mjs`: sitemap with `i18n: { defaultLocale: 'en', locales: { en: 'en', es: 'es' } }`, and a `filter` that excludes `/og/`
  - `BaseLayout.astro`: OG and Twitter meta, canonical, JSON-LD on home and about, `<Analytics />` from `@vercel/analytics/astro`

**Interfaces:**
- Consumes: `BaseLayout.ogImage` (Task 5).

- [ ] **Step 1: Write failing tests.** Run against a **production** build, without `PUBLIC_INCLUDE_DRAFTS`.
  - `/en/` has `meta[property="og:image"]` whose URL returns `image/png`.
  - `link[rel=canonical]` is absolute.
  - `script[type="application/ld+json"]` parses and has `@type === 'Person'`.
  - `/sitemap-0.xml` contains `/es/` and `/en/about/`, and does **not** contain `rag-evals` (a draft).
  - `/robots.txt` references the sitemap.
- [ ] **Step 2:** Run `pnpm e2e tests/e2e/seo.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Add a second Playwright project (`seo`) whose webServer omits the drafts env. To keep the sitemap free of drafts, filter it with the same draft logic: generate a list of draft URLs at config time, or exclude via `customPages`. This is the implementer's choice; the test pins it.
- [ ] **Step 4:** Run `pnpm e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: seo metadata, og images, sitemap, analytics`

### Task 8: CI, Lighthouse and deploy — DEFERRED (out of scope for now)

> **Replaced (2026-12-23).** The site deploys to AWS Amplify, not Vercel, and has no analytics. Follow `docs/superpowers/plans/2026-12-23-amplify-deploy.md` instead. The steps below are kept as history.

**Files:**
- Modify: `.github/workflows/ci.yml` (already exists with the `quality` and `e2e` jobs, see `docs/superpowers/specs/2026-12-01-github-ci-design.md`; add a `lighthouse` job and register it as a required check in `.github/rulesets/main.json`)
- Create: `lighthouserc.json`, `vercel.json` (only if needed; Astro static output works without it), `README.md` (how to add a project, how to replace samples, how to deploy)

- [ ] **Step 1:** Write `lighthouserc.json`:
  - URLs `/en/` and `/en/projects/rag-evals/`. Use the drafts-on build for this run only, so a case study exists.
  - Assertions `categories:performance|accessibility|best-practices|seo` `minScore: 0.95`.
- [ ] **Step 2:** Add a `lighthouse` job to the existing `ci.yml` (same setup steps as `quality`, then `pnpm build` with drafts on and `lhci autorun`). Add `lighthouse` to the required checks in `.github/rulesets/main.json` and re-apply it with `gh api -X PUT`.
- [ ] **Step 3:** Run `pnpm dlx @lhci/cli autorun` locally. Expected: all assertions pass. Fix any score regressions in the owning files.
- [ ] **Step 4:** Open a PR titled `ci: lighthouse budget` and squash-merge it once green.
- [ ] **Step 5: User step.** The repo already exists on GitHub with `main` protected. The user imports it in Vercel (Hobby), and picks `<name>.vercel.app`. The implementer then updates `site` in `astro.config.mjs` to that URL and opens a PR titled `chore: set production site url`.
- [ ] **Step 6:** On the Vercel preview, re-run the Lighthouse check, then do manual mobile and dark/light review before promoting to production.

---

## Self-review notes
- Spec coverage:
  - stack → T2–T8
  - IA pages and 404 → T5
  - case-study template → T4 sample + T5 layout
  - terminal visual + a11y → T1, T5
  - prompt dock (replaces ⌘K) → T6
  - visual direction → E in `docs/mockups/DECISION.md` (T1, done); ported in T5
  - OG/SEO/JSON-LD/analytics → T7
  - CI/Lighthouse/Vercel → T8
  - mockup validation → T1
  - Phase 2 AI and content work → out of scope (noted).
- Type names are checked across tasks: `Locale`, `t`, `localizePath`, `switchLocalePath`, `getProjects`, `LocalizedEntry`, `selectLocalized`, `projectSchema`, `AgentNodeId`, `SessionStep`, `EvalRun`, `TraceWaterfall`, `ConfigDiff`, the `agent:fire` event.
