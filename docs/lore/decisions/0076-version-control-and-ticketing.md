# 0076 — Version control, ticketing and the development loop

Status: Accepted, completed by [0090](0090-ticket-writing-process.md), [0105](0105-done-tickets-folder.md), [0106](0106-self-merge-until-walkable.md)
Date: 2026-12-16
Area: Technical + Process
Completes: [0051](0051-dev-workflow-and-testing.md) (the git flow it left open)
Related: [0075](0075-nx-monorepo.md)

## Context
[0051](0051-dev-workflow-and-testing.md) left the developer's git flow to come. The developer wants the project to show professional team practice on GitHub: tickets, one PR per concern, review, enforced naming rules and a clean history tied to tickets. It follows the developer's workplace process, with two deliberate differences: an Nx monorepo ([0075](0075-nx-monorepo.md)), and tickets kept as markdown in the repo instead of a ticketing service.

## Decision

The working rules live in [docs/procedures/](../../procedures/README.md). In summary:

### Docs layout
- `docs/lore/`: the game's canon (this folder).
- `docs/tickets/`: ticket markdown files and the board.
- `docs/procedures/`: development procedures.

### Tickets
- Numbered **AR-0001** onward, never reused. One ticket per concern, one file each: `docs/tickets/AR-0001-short-slug.md`.
- Grouped into **epics**; `docs/tickets/README.md` is the board.
- Written with full requirements, acceptance criteria and a test plan **before any code**, and only **after the lore docs are finished**.
- A ticket's status moves to Done inside its own PR.

### Naming rules (all at most 100 characters, lowercase kebab case)
- **Types:** `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `build`, `ci`, `perf`, plus the custom `ticketing`.
- **Commit subject:** `<type>: <kebab-description>`. The colon and the space after it are the only characters outside kebab case. The body is free text, including the `Co-Authored-By` trailer for AI-assisted commits (kept on purpose).
- **Branch:** `<type>-ar-NNNN-<slug>`, e.g. `feat-ar-0042-start-survey-command`.
- **PR title:** `<type>: ar-NNNN-<slug>`. With squash merging it becomes the commit on main.
- **Stacked PRs** add a part number: `feat-ar-0042-part-1-survey-schema`.
- **`ticketing` PRs** (adding one-off tickets) carry no ticket number. They are the only exception to one ticket per PR. The first full batch of tickets doesn't go through one-by-one PRs.

### Enforcement (two layers)
1. **Local git hooks** in `.githooks/`, enabled automatically on install. They reject a bad commit subject (`commit-msg`) and a bad branch name or a direct push to main (`pre-push`). No husky or commitlint: small in-repo scripts, no new dependencies.
2. **CI (GitHub Actions)**, a required check: branch name, PR title, every commit subject, PR description sections and ticket link. It runs alongside `nx affected` lint, typecheck, test and build. GitHub can't stop a PR from being opened, but a failing check blocks merging.

### Pull requests and merging
- PR descriptions follow a template (designed later) and match their ticket one to one.
- **Squash merge only.** Main gets one commit per ticket.
- **Stacked PRs** for large tickets: the first targets main, each next one targets the one before. Each layer is approved on its own diff, then the stack collapses top-down (top into its parent, and so on), and the base PR merges into main last.
- Branches are updated by rebasing, never by merging main into them.

### The loop
The developer assigns a ticket → Claude implements it on a branch → the developer tests in Postman or the browser → fixes, or approval → Claude pushes and opens the PR → automated review (Copilot, if the free tier allows) and CI → the developer reviews the diff, approves and squash merges → Claude pulls main to confirm the code landed.

### Initial commit
`chore: initial-commit` goes straight to main before branch protection is enabled. It contains the finished lore docs, the procedures, the tickets, the Nx scaffold, the git hooks and the CI workflow, so every later commit is checked.

### Pending
PR description template; Copilot review availability; repo visibility (public is recommended: free branch protection, required checks and unlimited Actions minutes).

## Alternatives considered
- **A ticketing service (Jira, Linear, GitHub Issues):** the developer chose in-repo tickets, so each ticket and its history travel with the code.
- **Merge commits or rebase merges:** noisier history; squash gives one commit per ticket.
- **Bottom-up stack merging:** lands value sooner but gives several commits per ticket.
- **husky + commitlint:** standard, but new dependencies for a check a short script can do.

## Consequences
- CLAUDE.md gains a development process section that points to the procedures.
- The CI convention check and the git hooks are part of the initial scaffold.
- Claude never pushes, opens PRs or merges outside this loop, and never bypasses hooks.
