# GitHub and CI rules: design

## Intent
Make it impossible to break `main`. Every change enters through a pull request with green checks, and the rules are kept simple enough for a one-person repo.

## Decisions (user)
- Trunk-based: `main` is the only long-lived branch. `feat/*` → PR → `main`. `develop` is retired.
- Solo maintainer: PR required, zero approvals (GitHub does not allow approving your own PR).
- Scope: rules and CI only. Lighthouse and the Vercel deploy stay in Task 8 of the site plan.

## Approaches
- **Rules as code (chosen).** The ruleset lives in `.github/rulesets/main.json` and is applied with `gh api`. It is versioned and reviewed in PRs, and rulesets are free on public repos.
- Classic branch protection set in the UI. Faster to set up, but not versioned, and GitHub is replacing it with rulesets.
- Merge queue and environments. Overkill for one person.

## Design
- `ci.yml` has two parallel jobs, which are the required checks. `quality` runs lint, `astro check`, Vitest and the build. `e2e` runs Playwright (`chromium` and `seo`) and caches the browsers by version. Other settings: `concurrency` cancels superseded runs, `permissions: contents: read`, Node comes from `.nvmrc`, pnpm comes from `packageManager`, and the install uses a frozen lockfile.
- `pr-title.yml` validates the PR title against Conventional Commits, because a squash merge turns that title into the commit on `main`. *(Implementer's call.)*
- Ruleset on the default branch:
  - PR required, with resolved conversations and squash-only merges.
  - `quality`, `e2e` and `pr-title` are required checks, in strict mode.
  - Linear history, no force-push, no deletion, no bypass actors.
- Repo settings: squash only, with the commit taken from the PR title and body. Delete the branch on merge, and allow auto-merge.
- Dependabot: weekly npm updates (minor and patch grouped) and monthly Actions updates (grouped). The prefixes `chore(deps)` and `ci(deps)` pass `pr-title`.
- `CONTRIBUTING.md` and a PR template document the flow.

## Non-goals
Lighthouse, Vercel, CODEOWNERS, required approvals, releases and versioning, CodeQL.
