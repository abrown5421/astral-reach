# AR-0370 — Ticket completion records the PR link

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E04 Dev tools |
| Status | Done |
| Size | S |
| Depends on | |
| Canon | [0076](../../lore/decisions/0076-version-control-and-ticketing.md), [0105](../../lore/decisions/0105-done-tickets-folder.md) |
| Branch | `fix-ar-0370-ticket-done-pr-links` |
| PR | [#61](https://github.com/abrown5421/astral-reach/pull/61) |

## Context

`npm run ticket:done -- AR-NNNN --pr <n>` says it records the PR link, but every completed ticket still has an empty PR row. Its pattern, `^\| PR \| .* \|$`, needs two spaces between the pipes, and a new ticket's row is `| PR | |` with one. 51 of the 53 tickets in `docs/tickets/done/` have no PR link.

## Requirements

1. `tools/complete-ticket.mjs` fills the PR row whether it is empty or not, and fails loudly if the ticket has no PR row.
2. `npm run check:tickets` fails when a Done ticket has no PR link, so the bug can't come back unnoticed.
3. Backfill: every done ticket without a link gets one, taken from its squash commit on main (`<type>: ar-NNNN-<slug> (#N)`). Tickets with no such commit (done before the initial commit, or merged under another subject) get their PR by hand from GitHub, or are listed in the PR if none exists.

## Acceptance criteria

- [x] Completing a ticket writes `| PR | [#N](https://github.com/abrown5421/astral-reach/pull/N) |`.
- [x] Done tickets link their PRs.
- [x] `npm run check:tickets` passes.

## Test plan

**Automated:**
- `npm run check:tickets` (with the new rule).
- Completing a real ticket afterward writes the link.

**Manual:**
- None.

## Out of scope

- Changing the ticket format.

## Notes

Found while merging E05.

Built with: the PR row pattern is now `^\| PR \|.*\|$` and the tool fails if a ticket has no PR row. `check:tickets` refuses a Done ticket without a link to its PR. Backfill: 49 links matched by branch name or PR title among merged PRs; AR-0034 and AR-0036 each matched two PRs (#33 was a stacking mishap during that batch), so they take the PR whose squash commit landed on main. All 53 links were then checked against the `(#N)` in main's squash commit subjects. This ticket's own link was written by the fixed tool.
