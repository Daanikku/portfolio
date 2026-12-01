# Orchestrated Constellation Hero Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the home hero (ASCII field + agent graph) with mockup H, the orchestrated code constellation. Move the whole site to its dark-only palette and fonts. Remove the light theme.

**Architecture:**
- The hero is a progressive island. The HTML ships a hidden h1, the orchestrator card and a `<nav>` of six constellation links to real pages, so it works without JS.
- A deferred script loads three.js and builds the scene. It turns the nav into projected labels and plays the orchestrator run.
- Layout and run timing are pure TypeScript modules with unit tests. Only `scene.ts` touches WebGL and the DOM.
- The prompt dock and section steps talk to the hero through document events.

**Tech Stack:** Astro 7, TypeScript strict, Tailwind v4 + `src/styles/global.css` tokens, three.js (new dependency), Vitest, Playwright.

**Spec:** `docs/mockups/DECISION.md`, section "Inicio v2" (tokens, fonts, behaviour). Reference build: `docs/mockups/h-orchestrated-constellation.html`. Port its shaders, camera rig, label projection and run logic from there; do not rewrite them from scratch.

## Global Constraints

- **Language:** English is the default locale. Every new UI string exists in `en` and `es` in `src/i18n/ui.ts`; the i18n unit test enforces key parity.
- **Theme:** dark only. No `[data-theme="light"]`, no `localStorage` theme, no theme toggle, no `/theme` dock command.
- **Tokens:** exactly the values in DECISION.md "Inicio v2 → Tokens". No violet anywhere.
- **Fonts:** self-hosted only (`public/fonts`, latin subset). Instrument Sans is variable, `wdth 75–100`, `wght 400–700`.
- **JS:** three.js loads via dynamic `import('three')` after first paint. No other new runtime dependency.
- **Motion:**
  - The render loop runs only while the hero intersects the viewport and `document.visibilityState === 'visible'`.
  - Under `prefers-reduced-motion` the scene shows one static frame and the run log is complete at once.
- **Accessibility:**
  - Every constellation label is a real `<a href>` to its page.
  - Panels are dialogs reachable by keyboard; Esc closes a panel and returns focus to its label.
  - The canvas is `aria-hidden`.
- **WebGL:** at most 1 context. With no WebGL, `<html>` gets class `no-gl` and the nav shows as a plain list.
- **Quality gate:** `pnpm lint && pnpm check && pnpm test && pnpm e2e` green; Lighthouse ≥ 95 on `/en/`.
- **Git:** work on branch `feat/constellation-hero` cut from `main`. Use Conventional Commits with lowercase subjects. Land it as one squash PR into `main` (see CONTRIBUTING.md).
- **Sample data:** stays marked `// SAMPLE: replace`.

## Review Focus

1. **No WebGL** (blocked GPU, old device): no console error, `no-gl` class, six links visible and clickable. Test lives in Task 5.
2. **Rapid task-chip clicks:** the previous run's timers are cancelled. The log never shows lines from two runs, and the summary agent count matches the last chip. Tests live in Task 3 (`cancel`) and Task 5 (e2e).
3. **Hero scrolled away, then back:** the loop stops off-screen and resumes without a jump; the run state survives. Test lives in Task 5 (`data-running` attribute toggles).
4. **Resize or rotate while a panel is open:** the camera offset recomputes, the panel stays open and the label stays focused. Test lives in Task 5.
5. **Spanish copy is longer:** orchestrator card and result chips must not overflow at 390 px. Test lives in Task 5 (no horizontal scroll on `/es/` at 390).

---

## File structure

| File | Responsibility |
|---|---|
| `src/styles/global.css` | New tokens and Instrument Sans `@font-face`. Light theme removed. Hero block replaced. |
| `public/fonts/instrument-sans-latin.woff2`, `LICENSE-instrument-sans.txt` | Self-hosted display font. |
| `src/data/about.ts` | Bio, experience and stack per locale, moved out of `about.astro` so the hero panels reuse them. |
| `src/data/constellation.ts` | Section ids, per-locale tokens, agent results, routing tasks. |
| `src/scripts/constellation/layout.ts` | Pure: seeded field generation (positions, glyph ids, groups, lines, centres). |
| `src/scripts/constellation/run.ts` | Pure: run plan and timeline for a task; cancellation. |
| `src/scripts/constellation/scene.ts` | three.js scene, shaders, camera rig, pointer, labels, panels, render loop. |
| `src/scripts/constellation/index.ts` | Entry: feature checks, deferred `import('three')`, event wiring. |
| `src/components/Constellation.astro` | Markup: nav of labels, orchestrator card, panels, canvas, readout. |
| `src/components/Hero.astro` | Hidden h1 plus `<Constellation>`. |
| `src/components/types.ts` | `SectionId` replaces `AgentNodeId`. |
| Deleted | `AgentGraph.astro`, `scripts/agent-graph.ts`, `ThemeToggle.astro`. |

---

### Task 1: Dark-only tokens, Instrument Sans, theme removal

**Files:**
- Modify: `src/styles/global.css` (`:root` block, delete `[data-theme="light"]` blocks incl. `header.bar` override, add `@font-face`)
- Create: `public/fonts/instrument-sans-latin.woff2`, `public/fonts/LICENSE-instrument-sans.txt`
- Modify: `src/layouts/BaseLayout.astro` (inline script keeps only `root.classList.add('js')`; remove `data-theme`; `theme-color` → `#07080b`; preload the new font)
- Modify: `src/components/Header.astro` (drop `ThemeToggle`); delete `src/components/ThemeToggle.astro`
- Modify: `src/components/PromptDock.astro`, `src/scripts/prompt-dock.ts` (drop `/theme` command and `'theme'` action)
- Modify: `src/i18n/ui.ts` (drop `theme.*`, `dock.cmd.theme` in both locales)
- Modify: `tests/e2e/dock.spec.ts` (delete the `/theme toggles the theme` test)
- Test: `tests/unit/tokens.test.ts`

**Interfaces:**
- Produces: CSS custom properties `--bg --surface --surface-2 --term --fg --muted --dim --border --grey --accent --accent-fill --on-accent --signal --bad` and the font family `"Instrument Sans"`. Keep the diff tint tokens (`--del-*`, `--add-*`, `--dot`), re-derived from `--bad` and `--accent` at the same alpha as today.

- [ ] **Step 1: Write the failing test.** `tests/unit/tokens.test.ts` reads `src/styles/global.css`, parses the first `:root { … }` block into a map, and asserts:
  - `contrast(t['--fg'|'--muted'|'--dim'|'--accent'|'--signal'|'--bad'], bg) >= 4.5` for each `bg` of `--bg`, `--surface`, `--surface-2`.
  - `contrast('--on-accent', '--accent-fill') >= 4.5`.
  - `css` does not contain `data-theme="light"`.
  - No token value has a hue in 250–290° with saturation > 25% (no violet).
  - `contrast` is the WCAG 2.x relative-luminance ratio, written inside the test file.
- [ ] **Step 2: Run** `pnpm vitest run tests/unit/tokens.test.ts`. Expected: FAIL (the lime `--accent` and light theme exist).
- [ ] **Step 3: Implement** the token values verbatim from DECISION.md and the deletions listed under Files.
  - Get the Instrument Sans woff2 from the `@fontsource-variable/instrument-sans` package (`files/*latin-wdth-normal.woff2`, with both axes). Copy it to `public/fonts`, then remove the package. Copy the OFL text into the licence file.
  - Download the package only after the user confirms.
- [ ] **Step 4: Run** `pnpm test && pnpm lint && pnpm check`. Expected: all PASS.
- [ ] **Step 5: Run** `pnpm e2e tests/e2e/dock.spec.ts tests/e2e/pages.spec.ts`. Expected: PASS. The hero tests still target the old hero, which is untouched so far.
- [ ] **Step 6: Commit** `feat: dark-only palette and instrument sans for the constellation hero`.

### Task 2: Hero data and shared about data

**Files:**
- Create: `src/data/about.ts`, `src/data/constellation.ts`
- Modify: `src/pages/[locale]/about.astro` (import from `about.ts`; markup unchanged)
- Modify: `src/components/types.ts`
- Test: `tests/unit/constellation-data.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // types.ts
  export type SectionId = 'about' | 'experience' | 'projects' | 'stack' | 'writing' | 'contact';
  export type TaskKey = 'intro' | 'rag' | 'stack' | 'contact';
  // about.ts
  export const about: Record<Locale, { lede: string; bio: string[]; experience: [string, string][] }>;
  export const stack: [string, string][];
  // constellation.ts
  export const SECTIONS: { id: SectionId; n: number; href: (l: Locale) => string }[];
  export const TOKENS: Record<SectionId, string[]>;          // hover tokens, locale-neutral
  export const RESULTS: Record<SectionId, { out: Record<Locale, string>; tok: number; ms: number }>;
  export const TASKS: Record<TaskKey, SectionId[]>;
  ```
- `AgentNodeId` is removed in Task 5. In this task, only add the new types.

- [ ] **Step 1: Write the failing test** `constellation-data.test.ts`:
  - `SECTIONS.map(s => s.id)` equals `['about','experience','projects','stack','writing','contact']`.
  - Member counts `n` are `[14,16,22,20,12,11]`.
  - `RESULTS` holds `tok`/`ms` of about 212/420, experience 318/610, projects 488/930, stack 264/540, writing 141/380 and contact 173/350, and has a non-empty `out.en` and `out.es` for each.
  - `TASKS.intro` is all six in `SECTIONS` order. `TASKS.rag` is `['projects','stack']`, `TASKS.stack` is `['stack','experience']` and `TASKS.contact` is `['contact','about']`.
  - `href('es')` for `projects` is `'/es/projects/'`, and for `experience` it is `'/es/about/#experience'`.
  - Every `TOKENS[id]` has 4–6 entries.
- [ ] **Step 2: Run** `pnpm vitest run tests/unit/constellation-data.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.**
  - Copy the copy text and token lists from the mockup (`CLUSTERS`, `RESULTS`) with the hrefs below.
  - Move the `copy`/`stack` objects out of `about.astro` unchanged.
  - Add `id="experience"` and `id="stack"` to the two `<h2>` lists in `about.astro`.
  - Hrefs: about → `/{l}/about/`, experience → `/{l}/about/#experience`, projects → `/{l}/projects/`, stack → `/{l}/about/#stack`, writing → `/{l}/writing/`, contact → `#contact` (the footer already has `id="contact"`).
- [ ] **Step 4: Run** `pnpm test && pnpm check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: data for the constellation hero`.

### Task 3: Pure layout and run modules

**Files:**
- Create: `src/scripts/constellation/layout.ts`, `src/scripts/constellation/run.ts`
- Test: `tests/unit/constellation-layout.test.ts`, `tests/unit/constellation-run.test.ts`

**Interfaces:**
- Consumes: `SECTIONS`, `RESULTS`, `TASKS` from Task 2.
- Produces:
  ```ts
  // layout.ts
  export const GLYPHS: readonly string[];          // the mockup's list; '</>' anchors, 'λ' the core
  export type Field = {
    positions: Float32Array; glyphs: Float32Array; groups: Float32Array; sizes: Float32Array; phases: Float32Array;
    lines: { positions: Float32Array; groups: Float32Array; alpha: Float32Array };
    centers: [number, number, number][];         // one per section, SECTIONS order
    members: [number, number, number][][];       // per section, members[i][0] === centers[i]
  };
  export function buildField(opts: { seed: number; background: number; webs: number }): Field;
  // run.ts
  export type RunEvent =
    | { at: number; kind: 'plan'; route: SectionId[] }
    | { at: number; kind: 'dispatch'; id: SectionId }
    | { at: number; kind: 'return'; id: SectionId; tok: number; ms: number }
    | { at: number; kind: 'done'; agents: number; tok: number; ms: number };
  export function planRun(task: TaskKey): RunEvent[];             // sorted by `at`, in ms
  export function scheduleRun(events: RunEvent[], on: (e: RunEvent) => void, opts: { instant: boolean }): () => void; // returns cancel
  ```

- [ ] **Step 1: Write the failing tests.**
  - **layout:**
    - `buildField({seed:7, background:1400, webs:180})` yields `positions.length/3 === 95 + 1 + 1400`. That is the sum of `n`, plus the core, plus the background.
    - Group `-3` appears exactly once, at `[0,0,0]`.
    - Each section's line count is `n-1+2`, from the MST plus 2 chords.
    - Every centre lies at distance 62 ± 1e-6 from the origin.
    - Two calls with the same seed are deep-equal; seeds 7 and 8 differ.
  - **run:**
    - `planRun('rag')` returns plan@380, dispatch projects@700, dispatch stack@960, return stack@1500 (960 + 540) and return projects@1630 (700 + 930), in that order.
    - The final `done` event has `agents: 2`, `tok: 752` and `at` equal to max(return) + 900.
    - `scheduleRun(…, {instant:true})` calls `on` synchronously for every event.
    - With fake timers, calling cancel after 800 ms prevents every later event.
- [ ] **Step 2: Run** `pnpm vitest run tests/unit/constellation-*.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Port the generation and timing from the mockup verbatim. Use the same seeded LCG (`seed*16807 % 2147483647`) and the golden-angle centres.
  - The dispatch stagger is `700 + k*260`.
  - Return `at` is dispatch `at` + `ms`.
  - `done` is max return + 900.
- [ ] **Step 4: Run** `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: constellation layout and run timeline`.

### Task 4: Scene and component

**Files:**
- Create: `src/scripts/constellation/scene.ts`, `src/scripts/constellation/index.ts`, `src/components/Constellation.astro`
- Modify: `src/components/Hero.astro`, `src/styles/global.css` (replace `.hero`, `#field`, `.hero-copy`, `.log`, `.hint` rules with the mockup's `.orch`, `.core`, `.res`, `.lbl`, `.tok`, `.readout`, `.panels` rules, scoped under `.hero`), `src/i18n/ui.ts` (remove `hero.big1–3`, `hero.h1a–c`, `hero.hint`; add `hero.h1`, `hero.system`, `hero.route`, `hero.task.*`, `hero.back`, `hero.hint`)
- Delete: `src/components/AgentGraph.astro`, `src/scripts/agent-graph.ts`
- Run: `pnpm add three` and `pnpm add -D @types/three`

**Interfaces:**
- Consumes: Task 2 data, Task 3 `buildField`, `planRun` and `scheduleRun`.
- Produces:
  - DOM contract (used by Task 5 and the e2e tests):
    - `section.hero[data-hero]` contains `h1.sr`, `aside.orch#orch[data-state="idle|running|done"]`, `ol#orch-log`, `.tasks button[data-task][aria-pressed]`, `nav#systems a.lbl[data-c="<SectionId>"][href]`, `section.panel#p-<SectionId>[role="dialog"][aria-modal="false"]`, `canvas#gl[aria-hidden]`, and `.hero[data-running="true|false"]`.
  - `startConstellation(root: HTMLElement, three: typeof import('three')): { run(task: TaskKey): void; fire(id: SectionId): void; destroy(): void }`, exported from `scene.ts`.

- [ ] **Step 1: Write the failing e2e** `tests/e2e/hero.spec.ts`:
  1. `/en/` has six `a.lbl` with hrefs from Task 2.
  2. After load, `#orch` reaches `data-state="done"` within 5 s and the last log line contains `6/6 agents`.
  3. `force`-clicking `a.lbl[data-c="projects"]` opens `#p-projects` (visible). Esc hides it, and `document.activeElement` is that label.
  4. Clicking `button[data-task="rag"]` gives `aria-pressed="true"` and a final log line containing `2/2 agents · 752 tok`.
  5. Scrolling the page to the bottom flips `.hero[data-running]` to `false`; scrolling back sets it to `true`.
- [ ] **Step 2: Run** `pnpm e2e tests/e2e/hero.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Port `h-orchestrated-constellation.html` into `scene.ts` and `Constellation.astro`, with these changes from the mockup:
  - **Containment:** the canvas and labels are `position:absolute` inside `.hero` (height `100svh`), not fixed. Panels stay `position:fixed`. Under the site header, the orchestrator card's `top` is `calc(var(--header-h) + 12px)`.
  - **Loading:** `index.ts` runs on `requestIdleCallback` (falling back to a 200 ms timeout). It checks `WebGL2RenderingContext` and a probe context; on failure it adds `no-gl` and returns. Otherwise it calls `await import('three')` and then `startConstellation`.
  - **Render loop gating:** an `IntersectionObserver` and `visibilitychange` set `data-running` and gate the loop.
  - **Panel content:**
    - about: `about.lede` and `about.bio`.
    - experience: `about.experience`.
    - stack: `stack`.
    - projects: the featured projects from `getProjects(locale)` (title, summary, metric).
    - writing: the latest `getWriting(locale)` entry.
    - contact: `site.email`, github, linkedin.
    - Each panel ends with a `.go` link to the section's href.
  - **Text:** all copy goes through `t(locale, …)`; result chips use `RESULTS[id].out[locale]`.
  - **Mobile:** below 768 px the panels are full-screen and the result chips are hidden, as in the mockup.
- [ ] **Step 4: Update** `tests/e2e/pages.spec.ts`. Change the "hero copy clears the header" test to measure `#orch` instead of `.hero-copy`. The no-JS test keeps `canvas` hidden and asserts the six `a.lbl` are visible.
- [ ] **Step 5: Run** `pnpm lint && pnpm check && pnpm test && pnpm e2e`. Expected: PASS.
  - If headless Chromium lacks WebGL, add `launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }` to the `chromium` project in `playwright.config.ts`.
- [ ] **Step 6: Commit** `feat: orchestrated constellation hero`.

### Task 5: Section ids, dock wiring, resilience

**Files:**
- Modify: `src/components/types.ts` (delete `AgentNodeId`), `SessionStep.astro`, `CaseHeading.astro`, `scripts/session.ts`, `scripts/prompt-dock.ts`, `PromptDock.astro`, and every `node=` usage (home → `projects`; about → `about`; writing pages → `writing`; footer → `contact`; projects index, case layout and all `CaseHeading` ids → `projects`)
- Modify: `src/scripts/constellation/index.ts`
- Test: `tests/e2e/hero.spec.ts` (extend), `tests/e2e/dock.spec.ts`

**Interfaces:**
- Consumes: `startConstellation` from Task 4.
- Produces these document events:
  - `agent:fire`, detail `SectionId`: sends one packet to that constellation and lights it.
  - `orchestrator:run`, detail `TaskKey`: reruns the orchestrator.
  - `agent:tokens`, detail `number`: emitted per `return` event (the dock status bar already listens).
  - The dock's `'graph'` action dispatches `orchestrator:run` with `'intro'` after scrolling to the top. Off the home page, it keeps navigating to `config.home`.

- [ ] **Step 1: Write the failing tests.**
  - **dock:** typing `/graph` on `/en/` and pressing Enter leaves `#orch` in `running` and then `done`, and changes the run number in the card header.
  - **hero, no WebGL:** with `page.addInitScript` overriding `HTMLCanvasElement.prototype.getContext` to return `null`, there are no page errors, `<html>` has class `no-gl`, and the six `a.lbl` are visible in normal flow (not absolutely positioned).
  - **hero, rapid chips:** clicking `rag`, `contact` and `stack` within 300 ms produces a log whose `plan →` line count is 1 and whose summary contains `2/2 agents` for `stack` (264 + 318 = 582 tok).
  - **hero, resize with an open panel:** open `projects`, then call `setViewportSize(1024, 768)` and back to 1440. `#p-projects` is still visible and focus is still inside it.
  - **hero, Spanish at 390:** `document.documentElement.scrollWidth <= 390` on `/es/`.
- [ ] **Step 2: Run** `pnpm e2e tests/e2e/hero.spec.ts tests/e2e/dock.spec.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the type swap, the remapping and the event listeners in `index.ts`. Fix whatever the resilience tests expose.
- [ ] **Step 4: Run** `pnpm lint && pnpm check && pnpm test && pnpm e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: wire section steps and the dock to the constellation`.

### Task 6: Final verification and PR

**Files:**
- Modify: `docs/mockups/DECISION.md` (append the date shipped under "Inicio v2")

- [ ] **Step 1:** Run `pnpm build && pnpm preview`. Take screenshots of `/en/` and `/es/` at 1440×900, 1024×768, 768×1024 and 390×844 (Playwright `page.screenshot`). Compare each against the mockup H screenshots: the scene draws, nothing overlaps the header or other elements, and no clusters are cut on first paint at 1440.
- [ ] **Step 2:** Run Lighthouse on the preview `/en/` (mobile and desktop). Expected: every category ≥ 95. If performance drops below, first check that `three` is in its own chunk and not in the entry bundle (`dist/_astro`).
- [ ] **Step 3:** Commit `docs: ship inicio v2`, push the branch and open a PR titled `feat: orchestrated constellation hero` with the screenshots in the description.
