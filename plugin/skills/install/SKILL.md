---
description: Install the dep-steward Dependabot pipeline into the current repository — read its workflows, show what will change, and write the workflow files. The GitHub settings are left to the user.
argument-hint: "[settings in plain words — e.g. no autofix, CI is called \"Build\", assign octocat]"
---

Set up **dep-steward** in the repository the user is working in: Dependabot auto-updates the dependencies, a Claude agent reviews each PR it opens, and a deterministic gate auto-merges only when it is safe.

The pipeline itself is code in `raphaelcm/dep-steward`, which GitHub runs as reusable workflows at a pinned commit. Installing writes two short workflow files that call it, plus `.github/dependabot.yml`, in the working tree. Everything on GitHub's side (a label, the secrets the workflows read, and one repository setting) is the user's to do, from the dep-steward README. Running this again is safe: it rewrites the same files and keeps their settings.

Apply what the user asked for in `$ARGUMENTS` to the settings in step 3.

## 1. Read the repository

Read these files and tell the user what you found.

- **The CI workflow:** read the top-level `name:` of each file in `.github/workflows/`. The gate merges only when this workflow passes, so it needs its exact name. When more than one could be "the" CI, ask the user which one gates merges. When there is none, say that the pipeline needs one, and stop.
- **An earlier dep-steward install:** `.github/dependabot-automerge/` (a directory) or `.github/dependabot-review-prompt.md` means a version before 0.18. Step 2 covers it.

## 2. Carry over an earlier install's settings

When an earlier install exists, read its settings from `.github/workflows/dependabot-review.yml` before replacing it, and use them in step 3:

- **model:** the value after `--model`, or of `model:`.
- **assignee:** the login after `--add-assignee`, or of `assignee:`, or none.
- **autofix:** on when the file has an `autofix:` job or `autofix: true`.
- **regeneration:** the `REGENERATE_COMMAND` and `REGENERATE_PATHS` values in the `regenerate:` job's `env:`, and its other `env:` entries as `NAME=VALUE` lines, or the `regenerate-*` values.

Those files are replaced in step 4, and these are removed:
- `.github/dependabot-automerge/`
- `.github/dependabot-review-prompt.md`
- `.github/dependabot-autofix-prompt.md`

## 3. Settings

| Setting | Default | Where it goes |
|---|---|---|
| CI name | from step 1 | every `__CI_NAME__` in the two workflow files |
| Assignee | ask the user for the GitHub login to assign escalated PRs to | every `__ASSIGNEE__`; an empty string assigns nobody |
| Model | `claude-opus-4-8` | `model:` in `dependabot-review.yml` |
| Autofix | on | `autofix:` in `dependabot-review.yml` and `dependabot-automerge.yml` (both the same) |
| Regeneration | off | `regenerate-command`, `regenerate-paths`, `regenerate-env` in `dependabot-review.yml` |

**Regeneration** is for a repo that commits code a generator writes from a dependency (a Prisma client, an API client) and whose CI checks it is in sync. After a bump, autofix can then push the regenerated code.
- If the repo has `prisma/schema.prisma`, `schema.prisma` or a `prisma.config.*` and an npm lockfile, ask whether to turn it on.
- For Prisma, the command is the `package.json` script that runs `prisma generate` (as `npm run <script>`), else `npx prisma generate`.
- The paths are the git-tracked `output` directories of its generators, space-separated.
- `regenerate-env` takes `NAME=VALUE` lines for the variables the generator reads (Prisma's `env()` calls). These values are committed in the workflow, so they must be placeholders, never secrets.

## 4. Show what will change, then write it

The two workflow files are `${CLAUDE_PLUGIN_ROOT}/templates/dependabot-review.yml` and `dependabot-automerge.yml`. Copy each to `.github/workflows/` under the same name, changing only the values in the settings table. The pinned commit after `@` is the release this plugin installs; keep it as it is.

Write `.github/dependabot.yml` from `${CLAUDE_PLUGIN_ROOT}/templates/dependabot.yml`: one `updates:` entry per row below whose files exist at the repo root, plus `github-actions`, which is always included. Each entry has the form:

```yaml
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
      day: monday
    groups:
      npm-minor-patch:
        update-types:
          - minor
          - patch
```

| Files at the repo root | package-ecosystem | group |
|---|---|---|
| `package.json` | `npm` | `npm-minor-patch` |
| `uv.lock` | `uv` | `uv-minor-patch` |
| `requirements.txt`, `Pipfile`, `poetry.lock`, `setup.py`, or `pyproject.toml` without `uv.lock` | `pip` | `pip-minor-patch` |
| `Cargo.toml` | `cargo` | `cargo-minor-patch` |
| `go.mod` | `gomod` | `gomod-minor-patch` |
| `Gemfile` or a `*.gemspec` | `bundler` | `bundler-minor-patch` |
| `composer.json` | `composer` | `composer-minor-patch` |
| `pom.xml` | `maven` | `maven-minor-patch` |
| `build.gradle` or `build.gradle.kts` | `gradle` | `gradle-minor-patch` |
| a `*.csproj`, `*.fsproj`, `*.vbproj` or `*.sln`, `packages.config`, or `Directory.Packages.props` | `nuget` | `nuget-minor-patch` |
| `Dockerfile`, `Containerfile`, or a `*.dockerfile` | `docker` | `docker-minor-patch` |
| (always) | `github-actions` | `actions-minor-patch` |

The group names matter: the gate recognises a minor/patch group by them.

Before writing, show the user each file as it will be (and for a reinstall, the diff), then write them. If `.github/dependabot.yml` exists, say what it held: the new one replaces it.

## 5. Report, and what the user does next

Tell the user:

- The files are ordinary changes in their working tree. They review, commit and merge them like any other change, and the pipeline starts when they reach the default branch.
- **The GitHub side is theirs to do**, and the pipeline does not run until it is done. The dep-steward README's section "Finish the setup on GitHub" lists each step: the label the pipeline escalates with, the secrets its workflows read (stored in both of GitHub's secret stores), the repository setting that lets the gate arm auto-merge, and, if their CI reads secrets, copying those for Dependabot's PRs. Give them the link: https://github.com/raphaelcm/dep-steward#finish-the-setup-on-github
- What happens next: Dependabot opens grouped minor/patch PRs that merge on green CI with no model call, and individual major PRs that get a changelog-grounded Claude review. Anything uncertain gets the `needs-human-review` label and is assigned to the assignee.
- **Upgrades:** Dependabot proposes new dep-steward releases as a PR that changes these workflow files, and the gate always leaves that PR to a person.
- `/dep-steward:summary` reports what the pipeline has handled once it has been running.
