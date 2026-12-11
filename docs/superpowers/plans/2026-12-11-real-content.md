# Real Portfolio Content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace every `SAMPLE: replace` placeholder with Daniel's real profile, projects and CV, and remove the Writing section.

**Architecture:** Content-only change on an Astro static site. Data lives in `src/data/*.ts`, `src/site.ts`, `src/i18n/ui.ts` and `src/content/projects/<locale>/<key>.mdx`. The one schema change adds a `status` field to projects. Writing is deleted end to end. The featured project's numbers come from a reproduction script run on the original repo's CSV.

**Tech Stack:** Astro 7, MDX, TypeScript, zod, vitest, Playwright, pnpm. Python via `uv` for the reproduction only.

**Spec:** `docs/superpowers/specs/2026-12-11-real-content-design.md`

## Global Constraints

- **Git: hands off.** Never run `git` or `gh`. Where a plan step says "Commit", print the commands for Daniel instead.
- Every string ships in `en` and `es`. UI strings go in `src/i18n/ui.ts`, not inline.
- Email `cardonamu.daniel@proton.me`. GitHub `https://github.com/daanikku`. LinkedIn `https://www.linkedin.com/in/daniel-andres-cardona-muñoz-9a4675407`. No phone number anywhere.
- Role EN: `Systems engineering student · AI agents & software architecture`. Role ES: `Ingeniero de sistemas en formación · agentes de IA y arquitectura de software`.
- Never invent metrics, companies or results. Nothing internal to Home Power.
- `summary` ≤ 160 chars. Biome: 2-space indent, single quotes, 100 columns.
- Before handing back: `pnpm lint && pnpm check && pnpm test && pnpm build && pnpm e2e` all green.
- Downloaded files go in their own empty dir (`/tmp/crisp-src`). Scripts go elsewhere (`/tmp/crisp-run`). Run Python with `-I`.

## Review Focus

1. **A visitor on a project that exists only in one locale.** The fallback notice must still work after the `agent-sample` fixture is gone. It stays covered by `tests/unit/content.test.ts` (synthetic ids). The e2e fallback tests are removed in Task 5, so check that the unit test is still there and passing.
2. **A tool chip whose value is not in `TOOLS`.** `/projects?tool=<x>` must not dim everything. Task 3 adds a unit test that every project `stack` value resolves through `toolId` to a listed tool.
3. **A stale link to `/en/writing/`.** It must 404 cleanly, and nothing in the header, dock, sitemap or OG may point at it. Covered in Task 2 by the e2e 404 loop and the seo unit test.
4. **Leftover placeholder text** (`SAMPLE`, `example.com`, `hello@`, `RAG-Evals`, `Triage`). Task 3 adds `tests/unit/placeholders.test.ts`.
5. **The home universe with 5 galaxies instead of 6.** Labels, marks and the orchestrator routes must still line up. Covered by the hero e2e updates in Task 2 and the browser check in Task 7.

---

### Task 1: Reproduce the crispness model results

**Files:**
- Create: `docs/content/crispness-results.md` (holds the script, its stdout, and notes on method)

**Interfaces:**
- Produces: a table of `model | MSE | RMSE | R²` for the 8 models, plus a statement of whether `Main.py` uses a train/test split. Task 5 copies these numbers verbatim.

- [ ] **Step 1: Fetch the sources.** Run `mkdir -p /tmp/crisp-src && curl -fsSL -o /tmp/crisp-src/datosmodelacion.csv https://raw.githubusercontent.com/Daanikku/crispness-predictive-model/main/datosmodelacion.csv && curl -fsSL -o /tmp/crisp-src/Main.py https://raw.githubusercontent.com/Daanikku/crispness-predictive-model/main/Main.py`. Expected: the CSV has 151 lines (a header plus 150 rows).
- [ ] **Step 2: Read `Main.py`** and note, for each of the 8 models, the exact preprocessing (polynomial degree, scaler), the hyperparameters, whether there is a train/test split, and which degree the UI defaults to.
- [ ] **Step 3: Write `/tmp/crisp-run/repro.py`.** It must not import `Main.py` (it opens Tkinter). It mirrors the preprocessing and hyperparameters from Step 2, takes the CSV path as `argv[1]`, and prints a Markdown table of MSE, RMSE and R² per model, sorted by RMSE. The NumPy neural net gets `np.random.seed(0)`. Use the same split as `Main.py`. If `Main.py` has no split, fit and score on all 150 points.
- [ ] **Step 4: Run it.** Run `uv run --no-project --with numpy,pandas,scikit-learn python -I /tmp/crisp-run/repro.py /tmp/crisp-src/datosmodelacion.csv`. Expected: 8 rows with finite numbers.
- [ ] **Step 5: Write `docs/content/crispness-results.md`.** Include the script, the output table, the split statement (`"in-sample error on all 150 points, no hold-out"` when there is no split), the best model, and the baseline (variance linear regression).

### Task 2: Remove the Writing section

**Files:**
- Delete: `src/pages/[locale]/writing/` and `src/content/writing/`
- Modify: `src/components/types.ts:29`, `src/data/constellation.ts`, `src/components/Constellation.astro`, `src/components/Header.astro:12`, `src/components/PromptDock.astro:31`, `src/content.config.ts`, `src/lib/content.ts`, `src/lib/schemas.ts`, `src/lib/seo.ts:6`, `src/pages/og/[...route].ts`, `src/i18n/ui.ts` (both locales)
- Test: `tests/unit/constellation-data.test.ts`, `tests/unit/seo.test.ts`, `tests/e2e/hero.spec.ts`, `tests/e2e/pages.spec.ts`

**Interfaces:**
- Produces: `SectionId = 'about' | 'experience' | 'projects' | 'stack' | 'contact'`. `ARMS: Record<'about' | 'projects' | 'contact', Arm[]>`. `detailCollections = ['projects'] as const`. `getWriting` and `writingSchema` no longer exist.

- [ ] **Step 1: Update the tests first.**
  - `constellation-data.test.ts`: set `ids` to `['about','experience','projects','stack','contact']`, delete the `writing` entry in the RESULTS expectation, and delete the `/es/writing/` href assertion.
  - `seo.test.ts`: drop the writing fixtures and assertions, and add `expect(detailCollections).toEqual(['projects'])`.
  - `hero.spec.ts`: remove `writing` from `HREFS`, rename the label test to "five galaxy labels…" with `toHaveCount(5)`, set the marks to `['@','Δ','</>','{}','→']`, and remove `writing` from the `ids` list and the paths loop at line 252.
  - `pages.spec.ts:29-35`: count 5, and click `Projects` expecting `/\/en\/projects\/$/`. Add `'/en/writing/'` to the 404 loop at line 120.
- [ ] **Step 2: Run** `pnpm vitest run tests/unit/constellation-data.test.ts tests/unit/seo.test.ts`. Expected: FAIL, because writing is still present.
- [ ] **Step 3: Delete everything listed under Files.** Delete the `ui.ts` keys `nav.writing`, `writing.*`, `hero.sec.writing`, `hero.go.writing`, `dock.cmd.writing` and `post.label`. In `Constellation.astro`, remove `getWriting`, `notes`, the `writing` galaxy and the `s.id === 'writing'` panel block (around line 175). Also check `src/scripts/prompt-dock.ts` and `src/scripts/session.ts` with `grep -rn writing src` until there are no hits.
- [ ] **Step 4: Run** `pnpm vitest run && pnpm check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit** (Daniel runs it): `git add -A && git commit -m "feat: remove the writing section"`

### Task 3: Real identity, about, stack and universe data

**Files:**
- Modify: `src/site.ts`, `src/data/about.ts`, `src/data/stack.ts`, `src/data/constellation.ts`, `src/components/PersonJsonLd.astro`, `src/i18n/ui.ts`
- Create: `tests/unit/placeholders.test.ts`, `tests/unit/stack.test.ts`
- Test: `tests/e2e/hero.spec.ts` (HREFS contact, stack galaxy test at lines 70–105), `tests/e2e/stack.spec.ts` (about-page hover test)

**Interfaces:**
- Produces: `Area = 'ai' | 'ml' | 'backend' | 'code' | 'tools'`. `TOOLS` ids: `llms, agents, mcp, rag, scikit-learn, pandas, numpy, matplotlib, nestjs, odoo, python, typescript, csharp (label 'c#'), git, aws, linux, unity, pygame, shell`. `ALIAS` adds `[/^sklearn$/, 'scikit-learn']` and `[/^c#$/, 'csharp']`. Task 5 uses only these ids in `stack`.

- [ ] **Step 1: Write `tests/unit/placeholders.test.ts`.** It walks `src/` (`fs.readdirSync` with `recursive: true`) and fails if any file contains `SAMPLE: replace`, `example.com`, `hello@`, `RAG-Evals` or `Triage Agent`. It excludes nothing.
- [ ] **Step 2: Write `tests/unit/stack.test.ts`.**
  - `AREAS` equals `['ai','ml','backend','code','tools']`.
  - Every `TOOLS` id is unique.
  - `toolId('sklearn') === 'scikit-learn'` and `toolId('C#') === 'csharp'`.
  - Every project's `stack` value, read from the frontmatter of `src/content/projects/**/*.mdx` with a regex on the `stack:` line, satisfies `TOOLS.some(t => t.id === toolId(v))`.
- [ ] **Step 3: Run both tests.** Expected: FAIL. Placeholders are present and the areas differ. Still FAIL after this task, because the old MDX remains until Task 5; that is expected.
- [ ] **Step 4: Write the data.**
  - **`site.ts`:** the URLs from Global Constraints, `handle: 'daanikku'`, and drop the SAMPLE comment.
  - **`about.ts`:**
    - lede = the role.
    - ES bio = the spec's approved paragraph, and EN = its translation. One paragraph each.
    - `experience` (same order in both locales, ES years `sep 2026 — hoy`, EN `Sep 2026 — now`):
      1. `Software engineering intern · Home Power Colombia`: backend in TypeScript/NestJS/Odoo; AI governance; agent harness with a custom runtime, built on my personal `agent-harness` project.
      2. `Systems Engineering · Universidad Católica Luis Amigó` (`2022 — 2027`), with the graduation month in the detail.
      3. `Google AI Essentials · Google` (`2026`).
      4. `Cloud Foundations · AWS` (`2025`).
      5. `B1 English · EF SET` (`2026`).
  - **`stack.ts`:** areas and tools as above. The area order in `toolsIn` follows the spec.
  - **`constellation.ts`:** drop SAMPLE. `TOKENS`:
    - about: `systems eng. student`, `ai agents`, `software architecture`, `luis amigó`, `grad 2027`
    - experience: `home power`, `intern`, `luis amigó`, `aws`, `google ai`
    - projects: the 5 keys from Task 5 plus `best RMSE`
    - stack: `python`, `typescript`, `nestjs`, `mcp`, `scikit-learn`, `linux`
    - contact: unchanged

    `ARMS.about`: role (`systems eng. student`, `ai agents`) · focus (`software architecture`, `machine learning`) · now (`home power intern`, `grad 2027`). `ARMS.projects` is the fallback only: arms `ml`, `agents`, `games`, `tooling` with the Task 5 ids. `RESULTS` stays as it is.
  - **`PersonJsonLd.astro`:** `jobTitle: 'Systems Engineering Student'`, `knowsAbout: ['AI agents','Software architecture','Machine learning','Backend development']`, and `alumniOf: { '@type': 'CollegeOrUniversity', name: 'Universidad Católica Luis Amigó' }`.
  - **`ui.ts`, both locales:**
    - `meta.title`: `Daniel Cardona — <role>`
    - `meta.description`: one sentence from the bio
    - `hero.h1`: `Daniel Cardona, <role>`
    - `hero.role`: the role, lowercase
    - `hero.contact`: open to junior software & AI engineering roles, email is fastest
    - `projects.lede`: "Academic, personal and in-progress work, with real numbers where there are any." (ES equivalent)
    - `contact.big1` / `contact.big2`: "Let's build" / "something reliable."
    - `contact.remote`: "open to junior roles · graduating Jul 2027"
    - `about.used`: "where I used it" / "dónde lo usé"
    - `dock.placeholder`, `dock.input`: keep
- [ ] **Step 5: Update the e2e tests.**
  - `hero.spec.ts` HREFS: `contact: 'mailto:cardonamu.daniel@proton.me'`.
  - The stack galaxy test: category `ai`, system `mcp`, `h2` text `mcp`, and the first orbit item contains `agent-harness`. Categories stay at 5.
  - `stack.spec.ts` about-page hover: chip `mcp` → hit contains `Agent Harness`, miss contains `Crispness`.
- [ ] **Step 6: Run** `pnpm check && pnpm vitest run tests/unit/stack.test.ts`. Expected: types pass. The stack test still fails on the old MDX until Task 5.
- [ ] **Step 7: Commit** (Daniel): `git add -A && git commit -m "feat: real profile, stack and universe data"`

### Task 4: Project `status` field

**Files:**
- Modify: `src/lib/schemas.ts`, `src/components/ProjectIndex.astro`, `src/components/CaseStudyLayout.astro`, `src/i18n/ui.ts`
- Test: `tests/unit/content.test.ts`

**Interfaces:**
- Produces: `projectSchema` gains `status: z.enum(['building', 'shipped']).default('shipped')`. UI key `project.status.building` = `in progress` / `en construcción`.

- [ ] **Step 1: Add the tests to `content.test.ts`:**
  - `projectSchema.parse(base).status === 'shipped'`
  - `safeParse({ ...base, status: 'building' }).success === true`
  - `safeParse({ ...base, status: 'wip' }).success === false`
- [ ] **Step 2: Run** `pnpm vitest run tests/unit/content.test.ts`. Expected: FAIL.
- [ ] **Step 3: Add the field.** When `status === 'building'`, render `<span class="status">{t(locale,'project.status.building')}</span>` next to the year in `ProjectIndex.astro` (line 38) and in the `CaseStudyLayout.astro` meta line (line 50). Style `.status` with existing tokens only (for example `--amber` or the accent token from `global.css`, uppercase mono, like `.metric small`).
- [ ] **Step 4: Run** `pnpm vitest run tests/unit/content.test.ts && pnpm check`. Expected: PASS.
- [ ] **Step 5: Commit** (Daniel): `git add -A && git commit -m "feat: mark in-progress projects"`

### Task 5: Real projects

**Files:**
- Delete: `src/content/projects/en/{rag-evals,agent-sample}.mdx`, `src/content/projects/es/rag-evals.mdx`
- Create: `src/content/projects/{en,es}/{crispness-model,agent-harness,snake-pixelart,heim,portfolio}.mdx` (10 files)
- Modify: `src/data/showcase.ts`
- Test: `tests/e2e/pages.spec.ts`, `tests/e2e/stack.spec.ts`, `tests/e2e/dock.spec.ts`, `tests/e2e/hero.spec.ts:253`

**Interfaces:**
- Consumes: the Task 1 numbers, the Task 3 tool ids, the Task 4 `status`.
- Produces: the `showcase['crispness-model']` type, `Showcase = { evalRun: EvalRunProps; stats: { en: Stat[]; es: Stat[] } }` (`tool`, `toolResult`, `lede`, `trace` and `diff` are unused anywhere and get dropped).

**Frontmatter (all `draft: false`):**

| key | title | date | featured/order | status | stack | links.repo |
|---|---|---|---|---|---|---|
| crispness-model | Crispness Model | 2026-03-01 | true / 1 | shipped | python, scikit-learn, numpy, pandas, matplotlib | https://github.com/Daanikku/crispness-predictive-model |
| agent-harness | Agent Harness | 2026-09-01 | false / 2 | building | typescript, llms, agents, mcp | none |
| snake-pixelart | Snake Pixel Art | 2026-09-01 | false / 3 | shipped | python, pygame | https://github.com/Daanikku/snake_pixelart |
| heim | heim | 2026-11-01 | false / 4 | shipped | shell, linux | https://github.com/Daanikku/heim |
| portfolio | Portfolio | 2026-12-01 | false / 5 | shipped | typescript, git | https://github.com/Daanikku/portfolio |

crispness `metric`: `{ label: 'best RMSE', value: '<rmse> dB · <model>' }`, taken from Task 1.

- [ ] **Step 1: Update the e2e tests.**
  - `pages.spec.ts`:
    - Replace `rag-evals` with `crispness-model` everywhere.
    - Delete the two `agent-sample` tests (untranslated notice and language switch). Replace the second with the same assertion on `/en/projects/snake-pixelart/` → `/es/projects/snake-pixelart/`.
    - Evidence-section headings become `['Results', 'Models']`.
    - The a11y-tree list becomes `['Data', 'Models', 'Results']`.
    - Mobile paths: crispness and snake in en and es.
  - `stack.spec.ts` filter test: `?tool=scikit-learn`. "Crispness Model" is not off and "Snake Pixel Art" is off. The no-JS test uses `/en/projects/crispness-model/` and the chip `scikit-learn`. Update the header comment.
  - `dock.spec.ts`: `/crispness-model`.
  - `hero.spec.ts:253`: use `/en/projects/crispness-model/`.
- [ ] **Step 2: Write `showcase['crispness-model']`.**
  - `evalRun`:
    - `suite: 'crispness-150'`, `n: 150`, `baseline: 'baseline = linear regression (Cov/Var), <split statement from Task 1>'`.
    - `bars`: R² of the top 3 models, clamped to 0–1.
    - `rows`: RMSE per model vs the baseline RMSE. `delta` is the % change and `good = rmse < baseline`.
  - `stats`: `150 measurements`, `8 models`, `best RMSE <x> dB`, in both locales.
- [ ] **Step 3: Write the 10 MDX files.** First person, plain and sober. EN headings use the strings in Step 1; ES uses `Problema · Datos · Modelos · Resultados · Qué cambiaría · Enlaces`.
  - **crispness-model:** TL;DR, Problem, Data, Models, Results (`<EvalRun>` plus `<StatRow>`), What I'd change, Links. Say it was an academic team project (Modelación, 3 authors) with a Tkinter app and a ReportLab PDF. State the split caveat from Task 1 in Results.
  - **agent-harness:** Problem (controlled, governed agent execution), Planned architecture (custom runtime, permissions, traces), Roadmap, and the relation to the Home Power work, with no internals.
  - **snake-pixelart:** MVC layout, the LCG as a code block (`a=1103515245, c=12345, m=32768`, period 32768), weighted food spawning (6 types), timed power-ups, top-5 ranking.
  - **heim:** fetch `https://raw.githubusercontent.com/Daanikku/heim/main/README.md` with curl and summarise it in 2–3 short sections.
  - **portfolio:** Astro static, bilingual, the three.js universe lazy-loaded with a no-WebGL fallback, CI with Playwright, the Lighthouse target.
- [ ] **Step 4: Run** `pnpm test && pnpm check && pnpm build`. Expected: PASS, including `placeholders.test.ts` and `stack.test.ts`.
- [ ] **Step 5: Run** `pnpm e2e`. Expected: PASS on both projects.
- [ ] **Step 6: Commit** (Daniel): `git add -A && git commit -m "feat: real projects"`

### Task 6: CV PDFs

**Files:**
- Modify: `public/cv/cv-es.pdf` (copied from `docs/content/references/Resume.pdf`), `public/cv/cv-en.pdf`
- Create: `scripts/cv/cv-en.html`, `scripts/cv/build-cv.ts` (Playwright `page.pdf`, Letter size), and `"gen:cv": "tsx scripts/cv/build-cv.ts"` in `package.json` (use whatever runner `gen:blockfont` uses).

- [ ] **Step 1: Copy the Spanish CV.** Run `cp docs/content/references/Resume.pdf public/cv/cv-es.pdf`.
- [ ] **Step 2: Write `cv-en.html`.** It mirrors Resume.pdf's layout and is a faithful English translation, with these differences: the Proton email, an **Experience** section with the Home Power internship (Sep 2026 – Present, the three LinkedIn bullets), no phone number, the LinkedIn URL from Global Constraints, and GitHub `github.com/daanikku`.
- [ ] **Step 3: Build it.** Run `pnpm gen:cv`, then `pdftotext public/cv/cv-en.pdf - | head -20`. Expected: the name, the Proton email, "Experience" and "Home Power Colombia". No phone number.
- [ ] **Step 4: Commit** (Daniel): `git add -A && git commit -m "feat: real cv in english and spanish"`

### Task 7: Final verification

- [ ] **Step 1: Run** `grep -rn "SAMPLE\|example.com\|hello@\|writing" src`. Expected: no output.
- [ ] **Step 2: Run** `pnpm lint && pnpm check && pnpm test && pnpm build && pnpm e2e`. Expected: all green.
- [ ] **Step 3: Check in the browser.** Run `pnpm dev` and check:
  - 5 galaxies on `/en/` and `/es/`, each opens
  - the stack categories
  - `/about` in both locales
  - `/projects` with the "in progress" tag
  - crispness `EvalRun` numbers equal `docs/content/crispness-results.md`
  - both CV downloads
- [ ] **Step 4: Give Daniel the branch and PR commands.** The current branch is `feat/stack-galaxy-categories`, which has unrelated uncommitted work, so he decides whether to branch from it or from `main`:

```bash
git switch -c feat/real-content
git add -A
git commit -m "feat: replace sample content with real profile"
git push -u origin feat/real-content
gh pr create --title "feat: replace sample content with real profile" --fill
```
