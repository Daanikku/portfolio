# Contributing

## Flow

`main` is the only long-lived branch and it is protected: every change lands through a pull request with green CI, merged with **squash**.

```bash
git switch main && git pull
git switch -c feat/short-name        # or fix/, docs/, ci/, chore/
# ...commit as you go...
git push -u origin HEAD
gh pr create --fill                  # title must be `type: subject`
gh pr merge --squash --auto          # merges by itself once CI is green
```

The branch is deleted automatically after the merge.

## PR title

The squash commit on `main` takes the PR title, so it must follow [Conventional Commits](https://www.conventionalcommits.org/): `feat: …`, `fix: …`, `docs: …`, `test: …`, `refactor: …`, `chore: …`, `ci: …`. The subject starts lowercase. The `pr-title` check enforces it.

## Required checks

| Check      | What it runs                               | Locally                                              |
| ---------- | ------------------------------------------ | ---------------------------------------------------- |
| `quality`  | Biome lint, `astro check`, Vitest, build   | `pnpm lint && pnpm check && pnpm test && pnpm build` |
| `e2e`      | Playwright (`chromium` and `seo` projects) | `pnpm e2e`                                           |
| `pr-title` | Conventional Commit title                  | —                                                    |

The branch must be up to date with `main` before merging (GitHub offers an "Update branch" button).

## Rules on `main`

Defined as code in [`.github/rulesets/main.json`](.github/rulesets/main.json): PR required (no approvals, since this is a one-person repo), resolved conversations, the three checks above, linear history, no force-push, no deletion, no bypass. To change them, edit the file in a PR and re-apply it:

```bash
gh api -X PUT repos/Daanikku/portfolio/rulesets/<id> --input .github/rulesets/main.json
```

## Deploy

AWS Amplify Gen 3 builds `main` after each merge and publishes it to <https://dcardona.dev>. Other branches are not deployed. The build settings are in [`amplify.jsonc`](amplify.jsonc). It runs `pnpm build:amplify`, the usual build plus the routes that make Amplify serve the site's own 404 page ([`scripts/amplify-output.ts`](scripts/amplify-output.ts)). If a build fails, the previous version stays online.

To undo a release, roll back first, which takes seconds and rebuilds nothing:

```bash
aws amplifygen3 rollback --env production
```

Then revert the change in a PR. Otherwise the next merge publishes it again.

The hosting is meant to cost nothing, so keep access logs off (they are billed by CloudWatch) and add no other AWS services. The full setup is in [the deploy plan](docs/superpowers/plans/2026-12-23-amplify-deploy.md).

## Dependencies

Dependabot opens grouped PRs weekly for npm (minor and patch together, majors separate) and monthly for GitHub Actions. They go through the same checks.
