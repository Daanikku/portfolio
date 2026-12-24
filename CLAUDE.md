# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Personal portfolio site: Astro 7 (static), MDX content, plain CSS, three.js hero. Bilingual (`en`, `es`). Node ≥ 24 (`.nvmrc`), pnpm.

## Commands

```bash
pnpm dev                 # dev server (drafts visible)
pnpm lint                # biome check (pnpm format to auto-fix)
pnpm check               # astro check (types)
pnpm test                # vitest, tests/unit/**/*.test.ts
pnpm vitest run tests/unit/i18n.test.ts      # one unit file (-t "name" for one test)
pnpm e2e                 # playwright; builds and previews two servers itself
pnpm e2e tests/e2e/hero.spec.ts --project chromium   # one e2e file
pnpm gen:cv              # regenerate public/cv/*.pdf (needs Playwright Chromium)
pnpm gen:blockfont       # regenerate src/lib/blockfont-glyphs.ts (needs Playwright Chromium)
```

CI (`quality` + `e2e` + `pr-title`) runs: `pnpm lint && pnpm check && pnpm test && pnpm build`, then `pnpm e2e`. Run them before pushing.

## Git: hands off

Never run git (or `gh`) commands yourself. When a branch, commit, push or PR is needed, give the user the exact commands to run instead.

## Workflow (from CONTRIBUTING.md)

- `main` is protected; every change goes through a PR, squash-merged, with green CI and the branch up to date.
- Branch names: `feat/`, `fix/`, `docs/`, `ci/`, `chore/`.
- The PR title becomes the commit on `main`. It must be a Conventional Commit with a lowercase subject (`feat: …`), enforced by the `pr-title` check.
- Branch rules live as code in `.github/rulesets/main.json`.

## Deploy

AWS Amplify Gen 3 (`aws amplifygen3`, not `aws amplify` or `npx ampx`) builds `main` on each merge and serves it at `https://dcardona.dev`. Settings are in `amplify.jsonc`. It runs `pnpm build:amplify`: the usual build, then `scripts/amplify-output.ts`, which copies `dist` to `.amplify` with the routes that answer an unknown address with `404.html` (on its own, or with its Astro adapter, Amplify answers with plain text). The site is static, and a static site cannot set response headers there. The plan is `docs/superpowers/plans/2026-12-23-amplify-deploy.md`.

The user runs the AWS commands; give them the exact ones. Ask for a yes before anything that touches production, IAM, the domain or a deletion. AWS must cost 0 USD: access and firewall logs stay off, and no paid plan, alarm or other service is added.

## Architecture

**Routing and i18n.** All pages live under `src/pages/[locale]/` (`prefixDefaultLocale: true`). `src/pages/index.astro` only redirects to `/en/`. Besides the home, a page holds only the text a window loads (`TextLayout.astro`: no header, dock or footer, `noindex`). Its inline script goes to that window before first paint when WebGL2 works (`windowMap` in `route.ts`), so the text is read only without WebGL2 or JavaScript. They also stay put where `sessionStorage` is blocked. If the scene fails, `fail` in `constellation/index.ts` sets `no-gl` in `sessionStorage`, which stops the pages redirecting, and sends a window's address to its text (`textUrlFor`). If the home's script does not load at all, an inline guard in `Constellation.astro` does the same. E2E tests set that key to read a text page. `src/i18n/` holds the locale list, the `t(locale, key)` UI dictionary (`ui.ts`, falls back to `en`) and path helpers (`localizePath`, `switchLocalePath`). Add UI strings to `ui.ts`, not inline.

**Content.** `src/content/projects/<locale>/<key>.mdx`, schema in `src/lib/schemas.ts`. Entry ids are `<locale>/<translationKey>`. Always read content through `getProjects` (`src/lib/content.ts`). It calls `selectLocalized` (`src/lib/localize.ts`), which returns one entry per key: the requested locale if it exists, otherwise another locale's version flagged `isFallback`. Fallback pages show `UntranslatedNotice`.

**Project figures.** Each section of a project opens with its point, then a figure (`docs/mockups/n-project-visuals.html`, A). The components are in `src/components/figures/` over the shell `Figure.astro`, their styles in `src/styles/figures.css`, and their copy and numbers in `src/data/figures/<project>.ts`, in both locales. They ship no JavaScript, because the reader window drops a page's scripts: a switch is a radio group, and CSS shows the `[data-on]` parts of the chosen option. What can be computed is computed at build time (`src/lib/regression.ts`, `lcg.ts`, `contrast.ts`) and checked against the published numbers in `tests/unit/figures.test.ts`. Global class names clash with the universe's, so check `global.css` before adding one.

**Drafts.** Visible in `pnpm dev` or when `PUBLIC_INCLUDE_DRAFTS=true`. Only `test-fixture` is a draft: it is there for the tests. Playwright's `chromium` project builds with drafts on (port 4331). The `seo` project builds into `dist-seo` with drafts off (port 4332) and only runs `seo.spec.ts`. Neither uses 4321, so an open `pnpm dev` does not stand in for the build.

**SEO.** Only the homes are meant to be found: there is no sitemap, and each locale has one OG image (`src/pages/og/[...route].ts`, astro-og-canvas). `BaseLayout` (the home and the 404) builds the canonical, hreflang alternates and OG tags. They use `site` in `astro.config.mjs`, `https://dcardona.dev`.

**Home = universe.** `/[locale]/` renders only `Hero` → `Constellation.astro` with `BaseLayout bare` (no footer, one screen). The design spec is `docs/mockups/DECISION.md` ("Inicio v3"), ported from `docs/mockups/i-universe.html`. Three levels: the universe (one galaxy per section around the name), a galaxy (its arms and star systems, with the section panel) and a system (what orbits it, seen only through its window). Universe → galaxy is a warp jump, galaxy → system a dive through its stars, Esc climbs back. Code is in `src/scripts/constellation/`:

- `index.ts`: boot. Checks WebGL2 and lazy-imports `scene.ts` (three.js) on idle. On failure it adds `no-gl` to `<html>`, and the constellation falls back to a plain link list.
- `home.ts` (pure, unit-tested), `space.ts`, `preview.ts`: the home as a place to turn (`docs/mockups/z-home-diorama.html`). `home.ts` puts the galaxies on one plane, picks the camera's limits per screen shape (`Shape`) and answers how far it must stand so no name leaves the sky (`fitAt`) and where the elements round a galaxy go (`ringAt`). `space.ts` is the dust, glyphs and far galaxies round them. `preview.ts` moves what a galaxy holds (`around` in `Constellation.astro`, three to five elements) out of its name while it is pointed at.
- `layout.ts`, `run.ts`: pure functions (no DOM, no three), unit-tested. `layout.ts` has the spiral (the galaxy shader runs the same formula; a section's galaxy turns as one piece, because its arms are categories), galaxy fields, systems, links and orbits. `run.ts` turns a list of sections into a timed event list (dispatch, return, done). `math.ts` has the curves these modules share.
- `scene.ts`: puts the pieces together and draws each frame, in an order they depend on (camera, what stands by it, texts, the stars that dim by them). Each piece is a `createX` that owns its state and is handed what it needs; none reaches into another's.
  - What is drawn: `kit.ts` (shared uniforms, materials, sprites), `stars.ts` (a galaxy's stars and their shader), `universe.ts`, `galaxy.ts` and `system.ts` (the three levels), `logos.ts`.
  - The screen: `screen.ts` (sizes and free sky), `camera.ts` (the rig and its goal), `names.ts` (the home's labels), `tags.ts` (the chips over a galaxy or a system), `panels.ts`.
  - Movement: `journey.ts` (where the visitor is, as a union by level, and the steps between levels), `trips.ts` and `flight.ts` (how those look), `windows.ts` (the open window and the URL), `views.ts` (what a window shows), `input.ts` (pointer, wheel, keys).
  - Pure and unit-tested: `port.ts` (the lenses and how a porthole frames), `home-turn.ts`, `lights.ts` (the run's packets and glow), `player.ts` (the one move that is playing).
- The levels: a galaxy rests on the centre of the sky its panel leaves free, seen through its own lens (`GAL_FOV`); its labels are laid out by `unstack` / `columnOf` (`tags.ts`) and dim the stars beside them (`hush` in `scene.ts`). The home's small galaxies are the ones that open, made small (`docs/mockups/x-home-galaxies.html`, 4): the same arms and turn, with the section's name as their core. They rest at `PLACES` (`layout.ts`: wide, tall, slim and low screens), each disc fixed in space; the visitor orbits them (drag, wheel, pinch, arrows) and the camera turns slowly on its own (`TURN` in `home-turn.ts`), stopping while one is pointed at. Upright and short windows move them round an oval (`standAt`), and a phone on its side only swings. `[data-home-view]`, Esc or a double click on the sky bring the opening view back.
- `dive.ts` (pure, unit-tested), `trails.ts`: the trip from a galaxy to a system and back (`docs/mockups/ab-system-travel.html`, 1B). The galaxy holds still and the camera goes through it: `divePose` is the camera at `p` (0 galaxy, 1 system), `diveLook` what shows on the way, and `waveAt` the front of the lime wave that leaves the star. The system waits on its arm at `SYSTEM_K` of its size; `growAt` scales the world round it so it lands at its window's size. `dive` and `climb` in `trips.ts` play it, `end` puts the galaxy back. `trails.ts` joins each star to where it was `TRAIL` seconds ago; it repeats the star's place from `GALAXY_VS`, so change both together.
- `reader.ts`, `windows.ts`, `route.ts`: the reader window (`ReaderWindow.astro`, a modal `<dialog>`). It holds a section's or a system's full text over the dimmed scene, and the render loop pauses while it is open. Sections and projects fetch their text page and move its `<main>` in (skills and experience, only their section of `/about/`), so the same text is the no-WebGL fallback. Contact and systems without a page are built from the scene's data. The route lives in the hash (`#about`, `#projects/agent-harness`; `route.ts` is pure and unit-tested). A hash travels there the way a visitor would (warp, category, dive) and opens the window. Picking a system opens it directly. A system's window has a porthole for a head (`docs/mockups/k-system-landing.html`, idea C; its look is `r-system-head.html`, B): the scene keeps rendering and frames the system in it (`framePort` in `port.ts`) close up, a sun of glyphs at the right end (`sunAt`) through a long lens (`PORT_FOV`), with logos and no text in orbit. A planet's name shows while it, or its link in the window, is pointed at (`hot` in `system.ts`); without a logo it shows initials. The system's own logo is a small mark by the kicker (`data-port-logo`), which becomes the badge; a shade with the porthole cut out replaces the backdrop, and scrolling closes it into a badge (`--k`). A system's name is never cut: `fitTitle` sizes it on one line or two, and an experience's says its role, with the org and years under it (`splitRole` in `about.ts`; `docs/mockups/dd-long-titles.html`, B). The header links and the dock's commands go to `/<locale>/#<section>` when WebGL2 exists. A window has one way out, `← back` (`data-reader-back`; Esc, the backdrop and the browser's Back do the same): it clears the hash and leaves the visitor in the galaxy. A system never rests without its window, so leaving it climbs (`climb` in `windows.ts`).
- The about window (`docs/mockups/bb-about-nav.html`, C) is one element for `#about` and its topics (`aboutText` in `views.ts`, `[data-about-reader]` in `Constellation.astro`): three columns with the summaries that shrink to their names once a topic is open. Between them the window folds, the camera climbs out of one system, crosses the galaxy and dives straight into the next, or stays over the whole galaxy, and the window unfolds as it lands (`flight.ts`, `flightPose` in `dive.ts`; `docs/mockups/cc-about-travel.html`, C); with reduced motion the window stays and its text changes. Every other link inside a window closes it and travels level by level.
- `galaxy-head.ts`: a section's window has its galaxy for a head (`docs/mockups/w-galaxy-heads.html`, 5). The level's own galaxy fades into this one as the window opens (`section-head.ts`): it runs the same spiral and turn, so the arms match, but its glyphs are kept apart so each reads (`headStars` in `layout.ts`) and the core lights them. A star and a category's name stand on each arm (HTML in `data-port-arms`), and pointing at one lights it. The camera holds still: it never follows the pointer. The kicker says what the section holds (`head.*` strings in `ui.ts`, counted with `tn`).
- Data comes from `src/data/constellation.ts` (`SECTIONS` with each section's bullet `mark`, `LATENCY`, `CONTACT_ARMS`). The stack and experience galaxies read `src/data`, projects the content collection. Experience is grouped by `RoleKind` (work, education, certs) through `rolesByKind` in `src/data/about.ts`: a new entry goes in both locales there, newest first, and shows up on the about text page, the panel and the galaxy. `CATEGORISED` lists the galaxies that always show their arms as categories; the others do once they hold more than six systems. The section id type is in `src/components/types.ts`.

**Cross-component events.** Scripts talk through `document` CustomEvents rather than imports: `orchestrator:run` reruns the opening animation (the dock's `/graph`, in `src/scripts/prompt-dock.ts`) and `tool:hover` lights a tool's system or the projects galaxy (the chips, in `src/scripts/tool-filter.ts`). `src/scripts/session.ts` plays staged sections when they scroll into view; only the 404's footer is one.

**Progressive enhancement.** Content lives in the HTML. Scripts add the `.staging` class or reveal `hidden` elements, so pages work without JS. Every animation must honour `prefers-reduced-motion`, which means showing the final state instantly.

**Logos.** Tools (`icon` in `src/data/stack.ts`) and experience orgs (`Org` in `src/data/about.ts`) show real logos from `public/icons/*.svg` via `Logo.astro`; the hero passes them as `config.icons` (label → URL) to its system chips, planets, rows and the window's kicker. Concepts without a brand (llms, agents, rag, pygame) use Lucide glyphs. Files were fetched with the taste-skill `icons.mjs` (sources in `icons-credits.json`), minified with svgo, and dark marks (MCP, Unity, AWS text, pandas bars, glyph strokes) recoloured to `#e9edf2` for the dark theme. `public/icons` is excluded from Biome. An org without a logo shows its initials. Skills (and the about topics) are drawn as lime (`--accent`) silhouettes through a CSS mask, like the hero's preview row: `Logo mono` (`.logo-mono`), `.ic-mono` in the scene (labels in `config.mono`), and lime-tinted sprites in orbit; orgs keep their own colours. A logo whose details are white on a filled shape needs a `-mono.svg` where they are holes (`typescript-`, `c-sharp-`, `bash-`, `matplotlib-mono`).

**ASCII banners.** `AsciiTitle` renders text with `src/lib/blockfont.ts`, using the generated bitmaps in `blockfont-glyphs.ts`. Don't hand-edit that file; change `CHARSET` in `scripts/gen-blockfont.ts` and regenerate.

## Design constraints

- Dark theme only. Colour tokens are defined in `:root` in `src/styles/global.css`, and their values are specified in `docs/mockups/DECISION.md`. `tests/unit/tokens.test.ts` parses that CSS and requires text tokens to reach ≥ 4.5:1 contrast on `--bg` and `--surface`, with no violet hues. `--grey` is decorative only.
- `src/styles/reset.css` evens out the browser's defaults in a layer, so any rule of `global.css` wins over it. There is no CSS framework: a class does nothing until a stylesheet defines it.
- Fonts are self-hosted in `public/fonts`: Instrument Sans (display, uppercase, condensed), JetBrains Mono (UI), Inter (prose).
- three.js must stay lazy-loaded. The Lighthouse target is ≥ 95.

## Placeholders

The sample content is gone, and `tests/unit/placeholders.test.ts` keeps it out of `src/`. Planning docs and specs are in `docs/superpowers/` and `docs/mockups/`, and they are written partly in Spanish.

## Style

Biome: 2-space indent, single quotes, 100-column lines, organized imports. `docs/`, `.superpowers/` and `.claude/` are excluded from linting.
