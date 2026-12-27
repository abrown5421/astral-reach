# 0106 — Claude merges tickets with nothing to walk

Status: Superseded by [0115](0115-epic-track.md)
Date: 2026-12-22
Area: Process
Builds on: [0076](0076-version-control-and-ticketing.md) (the development loop), [0105](0105-done-tickets-folder.md)

## Context
The development loop has the developer test each ticket locally, approve it and squash merge it. For tickets with no API or UI (pure `packages/sim` work and tooling), that review only re-ran tests Claude had already run and CI runs again, then clicked merge. The developer asked to skip that layer until there is something to walk in Postman or the browser.

## Decision
- **Two tracks.** A ticket whose test plan has manual Postman requests or browser steps follows the **full loop**. Every other ticket (no API or UI to walk) follows the **merge track**.
- **The merge track:** Claude implements with tests and runs the checks, completes the ticket, pushes, opens the PR with the template, assigns the developer, waits for CI, **squash merges only when every required check is green**, pulls main and reports what landed with the PR link. A red check is fixed on the branch first.
- **Unchanged on both tracks:** Claude still stops for real design calls where canon is silent, batched; never pushes to main, force-pushes main or uses `--no-verify`; and leaves PRs that change these process rules for the developer to merge.
- **The developer can pull any ticket back** to the full loop by saying so, and can review merged PRs at any time.

## Alternatives considered
- **Keep the full loop for everything:** redundant review for work with nothing to walk.
- **Batch several tickets into one PR:** breaks one ticket, one PR, one squash commit.

## Consequences
- Sim foundations move faster; the developer's attention goes to work they can walk.
- Branch protection still requires a PR and green checks for every merge, so the merge track can't skip CI.
