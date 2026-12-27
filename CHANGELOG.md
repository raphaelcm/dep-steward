# Changelog

Each release's notes, newest first. When a release PR merges and main's tests pass, CI tags the release and publishes its notes from here as the GitHub release. Earlier releases are on the [releases page](https://github.com/raphaelcm/dep-steward/releases).

## v0.19.1: The plugin's text names no package manager

Anthropic's plugin directory refused v0.19.0 with an automatic check that matches words: "Commands in the plugin's text", tagging the install skill. Its rule names package managers such as npm, `${...}` placeholders in a skill, and Claude Code options. The install skill named every package manager Dependabot manages, in the table it writes `.github/dependabot.yml` from, and in its Prisma regeneration steps.

- **The table moved to the README**, as [Ecosystems the install writes](https://github.com/raphaelcm/dep-steward#ecosystems-the-install-writes). `/dep-steward:install` reads it there and writes the same entries as before. `test/ecosystems.test.mjs` now holds that table to the gate's catalog.
- **Which regeneration command to give** is in the README's [Regenerated output](https://github.com/raphaelcm/dep-steward#regenerated-output), which now also says the jobs need an npm lockfile.
- The install skill no longer names Claude Code's model option or the plugin-root placeholder; it finds its templates beside its `skills/` folder.
- A new test in `test/plugin-policy.test.mjs` fails CI when any file in `plugin/` names a package manager, or a skill holds a `${...}` placeholder or a Claude Code option.

The review workflow, the gate and the seal step are unchanged apart from the pinned version.

### Upgrading

Merge the Dependabot PR that moves your workflow files to v0.19.1; the gate leaves it to you. No `with:` input changes.

## v0.19.0: The plugin only writes files; the GitHub side is yours, from the README

Anthropic's plugin directory refused v0.18.2, and kept that decision on appeal, because the install skill had Claude change your repository's settings and secrets: it turned on auto-merge, checked and handled the token, and copied your CI's secrets into the Dependabot store through a workflow log. The directory does not list plugins whose instructions move credentials that way.

- **`/dep-steward:install` writes two workflow files and `.github/dependabot.yml`, and nothing else.** It reads your workflows to find the CI name, asks whom to assign, shows each file, and writes it. It runs no `gh` command.
- **You finish the setup on GitHub**, from the README's new [Finish the setup on GitHub](https://github.com/raphaelcm/dep-steward#finish-the-setup-on-github) section: the `needs-human-review` label, "Allow auto-merge", and the token in both secret stores.
- **The seal workflow is no longer installed by the plugin.** It moved from `plugin/templates/` to [`templates/dependabot-seal.yml`](templates/dependabot-seal.yml). If your CI reads secrets, the README's [CI secrets for Dependabot](https://github.com/raphaelcm/dep-steward#ci-secrets-for-dependabot) shows how to add it and copy them yourself. The seal step itself is unchanged.
- **`/dep-steward:uninstall` deletes the files**, and the README's [Uninstall](https://github.com/raphaelcm/dep-steward#uninstall) lists the label and secrets to remove on GitHub.

The review workflow, the gate and the seal step are unchanged apart from the pinned version.

### Upgrading

Merge the Dependabot PR that moves your workflow files to v0.19.0; the gate leaves it to you. No `with:` input changes. An existing `.github/workflows/dependabot-seal.yml` keeps working, and that same PR moves it to v0.19.0 too.

## v0.18.2: The gate reads the newest CI run that was not cancelled, and a PR whose CI cannot finish reaches you

v0.18.1's gate could leave a Dependabot PR with green CI unmerged, and tell no one. When your CI starts several runs on one commit and cancels all but one (a CI that runs on `labeled` with `cancel-in-progress` does this when Dependabot opens and labels a PR in the same second), the gate read only the first run the API listed. That was often a cancelled duplicate, so the gate logged `ci_indeterminate` and stopped: no label, no assignee, no comment.

- **The gate reads every CI run on the PR's head.** The newest run that was not cancelled decides, and the head is pending while that run is still going. The head counts as cancelled only when every run on it was. Runs created in the same second are ordered by run id, so the result no longer depends on the order the API lists them in.
- **A PR whose CI cannot finish reaches you.** When nothing on the head is still running and nothing passed (every run was cancelled, or the newest one timed out or is waiting for approval), the gate adds `needs-human-review`, assigns your `assignee`, and comments once, saying to re-run CI or approve the waiting run. When that run goes green, the gate merges as usual.
- When the gate skips a PR, its log names the code and the reason, instead of saying "left for human review" on every wake-up.

The review workflow and the seal step are unchanged apart from the pinned version.

### Upgrading

Merge the Dependabot PR that moves your three workflow files to v0.18.2; the gate leaves it to you. No `with:` input changes, so there is nothing to reinstall.
