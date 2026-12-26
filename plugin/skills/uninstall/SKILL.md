---
description: Remove the dep-steward pipeline from the current repository — delete its files from the working tree, and point the user to the GitHub-side steps.
---

Remove **dep-steward** from the repository the user is working in. Its footprint is a handful of files under `.github/`, which this skill deletes, plus a label, secrets and one repository setting on GitHub, which the user removes themselves.

## 1. Find what is actually installed

Report what exists before removing anything — the repo may have only some of it, or a hand-edited variant.

- `.github/workflows/dependabot-review.yml`
- `.github/workflows/dependabot-automerge.yml`
- `.github/dependabot.yml`
- the seal workflow, if the user added it: the file in `.github/workflows/` whose `name:` is `Dependabot seal CI secrets`
- from an install before 0.18: `.github/dependabot-automerge/`, `.github/dependabot-review-prompt.md` and `.github/dependabot-autofix-prompt.md`

## 2. Confirm before acting

Show the user the exact list and get their go-ahead. One file deserves a specific callout rather than a blanket "removing everything":

- **`.github/dependabot.yml` may predate dep-steward.** The install writes it, but the user may have had Dependabot configured before. Deleting it stops dependency updates entirely. Ask whether to delete it or keep it, and say that keeping it means updates continue with no review and no gate.

## 3. Remove

Delete the files the user confirmed. The deletions are working-tree changes the user commits like any other change; the pipeline stops when that commit reaches the default branch.

## 4. What the user removes on GitHub

The label, the secrets in both of GitHub's secret stores, and the auto-merge setting stay until the user removes them. The dep-steward README's section "Uninstall" lists each one, including the second secret store that is easy to forget: https://github.com/raphaelcm/dep-steward#uninstall

Also tell them:

- **Open PRs labelled `needs-human-review` are waiting on them.** Removing the label loses that queue, so they may want to triage those first.
- **Merged PRs, review comments, and history stay.** Nothing is rewritten.
- The plugin itself is separate from the pipeline: uninstalling the dep-steward plugin removes these skills from Claude Code, and can be done independently of removing the pipeline from any repo.
