# Portfolio Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy the bilingual (EN/ES), terminal-style Astro portfolio for an AI engineer focused on LLMs, agents and RAG. It needs a case-study structure that forces evidence (evals, cost, trade-offs).

**Architecture:** Static Astro site. Content lives in MDX content collections with Zod schemas: one file per locale, linked by filename (`translationKey`). Native Astro i18n routing serves `/en/` and `/es/`, with `/` redirecting to `/en/`. The only client JS is a no-flash theme script and a vanilla-TS command palette. The site deploys to Vercel Hobby (`*.vercel.app`).

**Tech Stack:** Node 24, pnpm, Astro (latest stable via `create astro`), TypeScript strict, `@astrojs/mdx`, `@astrojs/sitemap`, Tailwind CSS v4 (`@tailwindcss/vite`), Biome, Vitest, Playwright, `astro-og-canvas`, Lighthouse CI, `@vercel/analytics`.

**Spec:** `docs/superpowers/specs/2026-11-30-portfolio-design.md`

**Scope note:** This plan covers the website only. These content tasks from the spec are the user's work and are **not** in this plan: upgrading repos, eval harnesses, writing real case studies, and the Phase 2 "Ask my portfolio" assistant. The site ships with clearly marked sample content (`draft: true`) that the user replaces.

## Global Constraints
- Locales are exactly `en` (default) and `es`. Every route is prefixed (`/en/...`, `/es/...`).
- WCAG AA contrast in both themes. Honor `prefers-reduced-motion` (no cursor blink, no transitions).
- Dark theme is the default. The background is near-black, not `#000`. There is exactly one accent color.
- Monospace font for headings and UI. Sans font for long-form body text.
- Zero client JS is required to read any page. JS only enhances (theme toggle, ⌘K palette).
- Lighthouse ≥ 95 in performance, accessibility, best practices and SEO, on home and one case study.
- Analytics must not use cookies. No consent banner.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. **A project that exists in only one locale.** Visiting the missing locale's URL shows the available-language version with a "not yet translated" notice. It does not 404, and the language switcher never links to a 404. Test in Task 4 and Task 5.
2. **Draft/sample content.** Entries with `draft: true` never appear in production lists, pages or `sitemap-*.xml`. Test in Task 4 and Task 7.
3. **JS disabled.** Every page renders and every nav link works. The palette button is hidden when JS is off. Test in Task 6.
4. **Mobile 375px with long titles and wide code blocks.** The page body has no horizontal overflow; code blocks scroll inside themselves. Test in Task 5.
5. **Unknown locale or path (`/fr/`, `/en/nope`).** Serves the styled 404 with links to both home pages. Test in Task 5.

---

### Task 1: Visual direction mockups (user gate)

**Files:**
- Create: `docs/mockups/a-phosphor-green.html`, `docs/mockups/b-amber.html`

**Interfaces:**
- Produces: the chosen token values, recorded in `docs/mockups/DECISION.md`: `--bg`, `--fg`, `--muted`, `--accent`, `--border`, light-theme equivalents, the mono font, and the sans font.

- [ ] **Step 1:** Build two static HTML mockups. Each shows the home hero (`$ whoami` prompt, title "AI Engineer — LLM apps, agents & RAG", one-line value prop, CTA row) and one case-study section with an eval results table. A: green accent (`#4ade80`-ish) + JetBrains Mono / Inter. B: amber accent (`#fbbf24`-ish) + Geist Mono / Geist. Both use a near-black background (`#0b0d0e`-ish).
- [ ] **Step 2:** Check accent-on-bg and fg-on-bg contrast for both themes (≥ 4.5:1) with a contrast tool, and adjust until they pass.
- [ ] **Step 3:** Show both mockups to the user in the browser pane. **Stop until the user picks one.** Record the choice in `DECISION.md`.
- [ ] **Step 4: Commit** `docs: visual direction mockups and decision`

### Task 2: Scaffold and tooling

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json` (extends `astro/tsconfigs/strict`), `biome.json`, `vitest.config.ts`, `playwright.config.ts`, `src/pages/index.astro` (temporary), `tests/e2e/smoke.spec.ts`, `.gitignore`, `.nvmrc` (`24`)

**Interfaces:**
- Produces these scripts: `dev`, `build`, `preview`, `check` (`astro check`), `lint` (`biome check .`), `test` (`vitest run`), `e2e` (`playwright test`, webServer = `pnpm build && pnpm preview` on port 4321).

- [ ] **Step 1:** Run `pnpm create astro@latest . --template minimal --typescript strict --no-install --no-git`, then `pnpm add @astrojs/mdx @astrojs/sitemap tailwindcss @tailwindcss/vite` and `pnpm add -D @biomejs/biome vitest @playwright/test`.
- [ ] **Step 2: Write the failing smoke test** in `tests/e2e/smoke.spec.ts`: `test('home responds', ...)` goes to `/` and expects status `< 400`.
- [ ] **Step 3:** Run `pnpm exec playwright install chromium && pnpm e2e`. Expected: FAIL, because the scripts or config don't exist yet.
- [ ] **Step 4:** Wire up the config. Register Tailwind through `vite.plugins`. Set `site` to `https://PLACEHOLDER.vercel.app` (the user replaces it in Task 8).
- [ ] **Step 5:** Run `pnpm lint && pnpm check && pnpm e2e`. Expected: all pass.
- [ ] **Step 6: Commit** `chore: scaffold astro project with tooling`

### Task 3: i18n core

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

- [ ] **Step 1: Write failing tests** in `tests/unit/i18n.test.ts`:
  - `t('es','nav.projects') === 'Proyectos'`
  - `t('en','nav.projects') === 'Projects'`
  - a key missing from `es` falls back to the `en` string (use a test-only key or cast)
  - `localizePath('/projects','es') === '/es/projects/'`
  - `switchLocalePath('/en/projects/rag-evals/','es') === '/es/projects/rag-evals/'`
  - `switchLocalePath('/en/','es') === '/es/'`
  - `isLocale('fr') === false`
- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement. `ui.ts` holds the `en` and `es` dictionaries (`nav.*`, `cta.*`, `case.*` section headings, `notice.untranslated`, `404.*`). `es` is typed `Partial<typeof en>`.
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: i18n routing and ui dictionaries`

### Task 4: Content collections

**Files:**
- Create: `src/content.config.ts`, `src/lib/content.ts`, `tests/unit/content.test.ts`
- Create sample entries: `src/content/projects/{en,es}/rag-evals.mdx` (`draft: true`), `src/content/projects/en/agent-sample.mdx` (EN only, `draft: true`), `src/content/writing/en/hello.mdx` (`draft: true`)

**Interfaces:**
- Consumes: `Locale` from Task 3.
- Produces:
  - Collection `projects` with schema fields: `title: string`, `summary: string` (≤160 chars), `date: date`, `featured: boolean` (default false), `order: number` (default 99), `metric: {label: string, value: string}` (required when `featured`, enforced via `.refine`), `stack: string[]`, `links: {repo?: url, demo?: url, post?: url}`, `draft: boolean` (default false). Entry id is `<locale>/<translationKey>`.
  - Collection `writing` with schema fields: `title`, `summary`, `date`, `tags: string[]`, `draft`.
  - From `src/lib/content.ts`:
    - `getProjects(locale: Locale, opts?: { featured?: boolean; includeDrafts?: boolean }): Promise<LocalizedEntry<'projects'>[]>`. Sorted by `order`, then by `date` descending. Drafts are excluded unless `includeDrafts` or `import.meta.env.DEV`. Fallback: a key missing in `locale` returns the other locale's entry with `isFallback: true`.
    - `getWriting(locale, opts?)`: same contract.
    - `type LocalizedEntry<C> = { entry: CollectionEntry<C>; key: string; locale: Locale; isFallback: boolean }`
  - The pure helpers are exported for unit tests: `selectLocalized(entries, locale, includeDrafts)` and `projectSchema`.

- [ ] **Step 1: Write failing tests** against the pure helpers:
  - the EN-only key under `es` returns `isFallback: true, locale: 'en'`
  - a draft entry is excluded when `includeDrafts=false`
  - `projectSchema.safeParse({...featured: true, no metric})` fails
  - the sort order puts `order:1` before `order:2`
- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL.
- [ ] **Step 3:** Implement the schemas, helpers and sample MDX. The sample case study uses every section heading from the spec template, in this order: TL;DR, Problem, Architecture, Evals, Cost & latency, Trade-offs, What I'd change, Links. Add `<!-- SAMPLE: replace -->` at the top of each sample file.
- [ ] **Step 4:** Run `pnpm test && pnpm check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: typed content collections with locale fallback`

### Task 5: Design tokens, layout and pages

**Files:**
- Create:
  - `src/styles/global.css` (Tailwind import, `@theme` tokens from `DECISION.md`, `[data-theme=light]` overrides, reduced-motion rules)
  - `src/layouts/BaseLayout.astro`
  - `src/components/{Header,Footer,LangSwitch,ThemeToggle,Prompt,ProjectCard,CaseStudyLayout,UntranslatedNotice}.astro`
  - `src/pages/[locale]/{index,about}.astro`, `src/pages/[locale]/projects/{index,[slug]}.astro`, `src/pages/[locale]/writing/{index,[slug]}.astro`, `src/pages/404.astro`
  - `public/cv/{cv-en,cv-es}.pdf` (placeholder PDFs; the user replaces them)
  - `tests/e2e/pages.spec.ts`
- Delete: the temporary `src/pages/index.astro`. The root redirect comes from i18n config.

**Interfaces:**
- Consumes: `t`, `switchLocalePath`, `localizePath` (Task 3); `getProjects` and `getWriting` (Task 4).
- Produces: `BaseLayout` props `{ title: string; description: string; locale: Locale; ogImage?: string; alternates?: Partial<Record<Locale,string>> }`. It renders `<html lang>`, the title and meta tags, `<link rel="alternate" hreflang>` for both locales plus `x-default`, a skip link, and an inline no-flash theme script that reads `localStorage.theme` and falls back to dark.
- `getStaticPaths` in `[slug]` emits every key for **both** locales, using the fallback from Task 4.

- [ ] **Step 1: Write failing e2e tests** in `tests/e2e/pages.spec.ts`. Run them against the preview with `PUBLIC_INCLUDE_DRAFTS=true`, so the samples render; set it on the Playwright webServer env and have `getProjects` read it.
  - `/` redirects to `/en/`.
  - `/en/` and `/es/` each have an `h1`, ≥1 project card, and a CV link with `href` `/cv/cv-en.pdf` or `/cv/cv-es.pdf` respectively.
  - `/es/projects/agent-sample/` returns 200 and shows the `notice.untranslated` text.
  - The `LangSwitch` link on `/en/projects/agent-sample/` points to `/es/projects/agent-sample/`.
  - `/en/projects/rag-evals/` contains headings for "Evals" and "Trade-offs".
  - `/fr/` and `/en/nope` show the 404 page with links to `/en/` and `/es/`.
  - At a 375×812 viewport on the case study page, `document.documentElement.scrollWidth <= 375`.
  - The theme toggle switches `data-theme` and the choice survives a reload.
- [ ] **Step 2:** Run `pnpm e2e`. Expected: FAIL.
- [ ] **Step 3:** Implement the layout, components and pages. Styling follows `DECISION.md`:
  - `$` / `>` prompts mark sections.
  - The cursor blinks in the hero only, and is disabled under reduced motion.
  - `pre` gets `overflow-x: auto`.
  - Prose uses the sans font with `max-width: 70ch`.
- [ ] **Step 4:** Run `pnpm e2e && pnpm check && pnpm lint`. Expected: PASS.
- [ ] **Step 5:** Visually check `/en/`, a case study and `/es/about/` in the browser pane: dark, light, and 375px wide.
- [ ] **Step 6: Commit** `feat: terminal design system, layouts and pages`

### Task 6: Command palette (⌘K)

**Files:**
- Create: `src/components/CommandPalette.astro` (markup plus `<script>` in vanilla TS), `tests/e2e/palette.spec.ts`
- Modify: `src/layouts/BaseLayout.astro` (include the palette), `src/components/Header.astro` (a trigger button with `hidden` that the script reveals)

**Interfaces:**
- Consumes: `localizePath`, `t`, and the project list (passed as a JSON data attribute built at render time).
- Produces: commands for Home, Projects, each project, Writing, About, Download CV, Switch language, Toggle theme, Copy email.

- [ ] **Step 1: Write failing tests:**
  - `Control+K` (and `Meta+K`) opens a `role="dialog"` with focus in the input.
  - typing "about" + Enter navigates to `/en/about/`.
  - `Escape` closes the dialog and returns focus to the trigger.
  - ArrowDown moves `aria-activedescendant`.
  - with `javaScriptEnabled: false`, the trigger button is not visible and the header nav links still work.
- [ ] **Step 2:** Run `pnpm e2e tests/e2e/palette.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement it on a native `<dialog>`, with substring filtering and focus trap by `<dialog>` modal semantics. No framework.
- [ ] **Step 4:** Run `pnpm e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: keyboard command palette`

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

### Task 8: CI, Lighthouse and deploy

**Files:**
- Create: `.github/workflows/ci.yml`, `lighthouserc.json`, `vercel.json` (only if needed; Astro static output works without it), `README.md` (how to add a project, how to replace samples, how to deploy)

- [ ] **Step 1:** Write `lighthouserc.json`:
  - URLs `/en/` and `/en/projects/rag-evals/`. Use the drafts-on build for this run only, so a case study exists.
  - Assertions `categories:performance|accessibility|best-practices|seo` `minScore: 0.95`.
- [ ] **Step 2:** Write `ci.yml`. It runs on push and PR with pnpm cache: `pnpm i --frozen-lockfile`, `lint`, `check`, `test`, `build`, `playwright install --with-deps chromium`, `e2e`, then `lhci autorun`.
- [ ] **Step 3:** Run `pnpm dlx @lhci/cli autorun` locally. Expected: all assertions pass. Fix any score regressions in the owning files.
- [ ] **Step 4: Commit** `ci: lint, typecheck, tests, e2e and lighthouse`
- [ ] **Step 5: User step.** The user creates the GitHub repo and pushes, imports it in Vercel (Hobby), and picks `<name>.vercel.app`. The implementer then updates `site` in `astro.config.mjs` to that URL and commits `chore: set production site url`.
- [ ] **Step 6:** On the Vercel preview, re-run the Lighthouse check, then do manual mobile and dark/light review before promoting to production.

---

## Self-review notes
- Spec coverage:
  - stack → T2–T8
  - IA pages and 404 → T5
  - case-study template → T4 sample + T5 layout
  - terminal visual + a11y → T1, T5
  - ⌘K → T6
  - OG/SEO/JSON-LD/analytics → T7
  - CI/Lighthouse/Vercel → T8
  - mockup validation → T1
  - Phase 2 AI and content work → out of scope (noted).
- Type names are checked across tasks: `Locale`, `t`, `localizePath`, `switchLocalePath`, `getProjects`, `LocalizedEntry`, `selectLocalized`, `projectSchema`.
