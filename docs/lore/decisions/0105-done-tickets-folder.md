# 0105 — Done tickets move to docs/tickets/done/

Status: Accepted
Date: 2026-12-22
Area: Process
Builds on: [0076](0076-version-control-and-ticketing.md) (tickets as markdown files, statuses, the development loop)

## Context
With 367 ticket files in one folder, finished work was only visible by opening a ticket or the board. The developer asked for completion to show at a glance, either with a `[COMPLETED]` name prefix or a separate folder.

## Decision
- **Done tickets live in `docs/tickets/done/`.** Every other status (Backlog, In progress, In review, Blocked, Cancelled) stays in `docs/tickets/`.
- **File names never change.** The ticket keeps its `AR-NNNN-slug.md` name, so the kebab-case naming rules hold and its number stays easy to find.
- **The move is part of completing the ticket** at step 9 of the development loop, in the ticket's own branch: `npm run ticket:done -- AR-NNNN --pr <number>` (`tools/complete-ticket.mjs`) sets Done, records the PR, ticks the criteria, updates the board, moves the file with `git mv` and rewrites every link to it.
- **Checked in CI:** `check:tickets` fails if a Done ticket is outside `done/` or a ticket with another status is inside it; `check:pr` expects the PR to link the ticket at its `done/` path.

## Alternatives considered
- **A `[COMPLETED]` prefix on the file name:** brackets and spaces break the kebab-case naming rules and make markdown links awkward; every link would still need rewriting.
- **Status only (no visible marker):** what we had; completion wasn't visible from the file list.

## Consequences
- `docs/tickets/` shows the work left; `docs/tickets/done/` shows the work finished.
- Links to a ticket change once, when it's completed; the script keeps them working, and old PR descriptions keep pointing at the pre-move path in their own commit.
