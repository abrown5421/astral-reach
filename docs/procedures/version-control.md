# Version control

## Types

Used in commit subjects, branch names and PR titles.

| Type | For |
|------|-----|
| `feat` | New functionality |
| `fix` | A bug fix |
| `docs` | Documentation and canon only |
| `chore` | Maintenance with no behavior change (dependencies, config) |
| `refactor` | Restructuring code without changing behavior |
| `test` | Adding or fixing tests only |
| `build` | Build system, Nx config, packaging |
| `ci` | CI workflows and checks |
| `perf` | Performance improvements |
| `ticketing` | Adding or changing tickets outside a ticket's own PR |

## Shared rules

Every commit subject, branch name and PR title:
- is **100 characters or fewer**;
- is **lowercase kebab case**: `a-z`, `0-9` and single hyphens, no other characters;
- the only exception: commit subjects and PR titles have `: ` (colon and space) after the type.

## Branch names

```
<type>-ar-NNNN-<slug>
<type>-ar-NNNN-part-N-<slug>     (a PR in a stack)
ticketing-<slug>                 (no ticket number)
```

Examples: `feat-ar-0042-start-survey-command`, `feat-ar-0042-part-2-survey-readouts`, `ticketing-add-cargo-loss-bug`.

Pattern: `^((feat|fix|docs|chore|refactor|test|build|ci|perf)-ar-[0-9]{4}(-part-[0-9]+)?|ticketing)(-[a-z0-9]+)+$`

## Commit messages

```
<type>: <kebab-description>

Optional free-text body explaining why.

Co-Authored-By: Claude <noreply@anthropic.com>
```

- Only the **subject line** follows the rules. The body is free text.
- The ticket number is optional in commits on a branch; it's required in the PR title, which becomes the commit on main.
- AI-assisted commits keep the `Co-Authored-By` trailer.

Example subjects: `feat: add-start-survey-command`, `test: cover-timer-catch-up-over-a-week`, `fix: stop-double-refund-on-cancel`.

Pattern: `^(feat|fix|docs|chore|refactor|test|build|ci|perf|ticketing): [a-z0-9]+(-[a-z0-9]+)*$`

## Enforcement

**Layer 1, local hooks** (`.githooks/`, enabled by the root `prepare` script setting `core.hooksPath`):
- `commit-msg` rejects a subject that breaks the rules;
- `pre-push` rejects a branch name that breaks the rules, and any push to main.

The hooks call small scripts in `tools/`, shared with CI so both layers use the same patterns. Never bypass them with `--no-verify`.

**Layer 2, CI:** the same checks run on every PR as a required check ([pull requests](pull-requests.md#ci-checks)), so a skipped hook is still caught.

## Keeping branches current

- Update a branch by **rebasing onto main** (or onto its parent in a stack), never by merging main into it. This keeps the branch free of merge commits that would break the subject rule.
- After a rebase, push with `--force-with-lease`, only to your own branch.

## Commits made by GitHub

Squash merges on GitHub add ` (#42)` to the subject. That's GitHub's link to the PR and is kept; the rules apply to commits we write.

## The initial commit

`chore: initial-commit` goes straight to main before branch protection is turned on. It contains the finished lore, the procedures, the tickets, the Nx scaffold, the hooks and the CI workflow, so every later commit is checked. After it, main only changes through PRs.

## Main branch protection (once on GitHub)

- Pull requests required; no direct pushes, no force pushes.
- Required checks: conventions, lint, typecheck, test, build, e2e.
- Squash merging only; linear history; branches deleted after merge.
