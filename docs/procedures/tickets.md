# Tickets

Tickets live in [docs/tickets/](../tickets/README.md) as markdown. No external ticketing service.

## When

- All tickets are written **before any code**, and only **after the lore docs are finished**.
- The first full batch ships in the initial commit. Later tickets (bugs, follow-ups, new functionality) are added by `ticketing` PRs.

## Writing the first batch ([0090](../lore/decisions/0090-ticket-writing-process.md))

1. **Epic map** (Q&A): epics, goals, canon covered, build order.
2. **Ticket outlines per epic** (Q&A): one line per ticket; numbers assigned on approval.
3. **Full tickets** (review): from the template, citing canon; only gaps come back as questions.
4. **Checks** after each epic: canon links, dependencies exist with no cycles, board matches files, every accepted decision covered by a ticket.

- One ticket is one reviewable PR, at most about a day of work (L).
- Numbers use provisional values in one tuning module in `packages/sim`, tagged with their numbers question; milestones (Q96) and favor (Q57) are settled when their epic is reached.
- The Nx scaffold, hooks, CI and initial commit aren't tickets; they're a checklist on the board.
- One epic per session.

## Numbering

- `AR-0001` onward, in order of creation. Numbers are never reused.
- File: `docs/tickets/AR-NNNN-short-slug.md` (kebab-case slug). Done tickets move to `docs/tickets/done/` ([0105](../lore/decisions/0105-done-tickets-folder.md)); the name never changes.
- A cancelled ticket keeps its file and number, with status **Cancelled** and a reason.

## Epics

- Tickets are grouped into epics: one per system or milestone area (e.g. *Foundations*, *Opening arc*, *Logistics*).
- Epics are listed on the [board](../tickets/README.md), each with a short goal and its tickets.

## Statuses

| Status | Meaning |
|--------|---------|
| **Backlog** | Written, not started |
| **In progress** | A branch exists and work is underway |
| **In review** | PR open |
| **Done** | Merged to main |
| **Blocked** | Waiting on another ticket or a decision (says which) |
| **Cancelled** | Won't be done (says why) |

Status changes are made in the ticket file and on the board inside the ticket's own branch, so the ticket and main never disagree. Done is set in the PR itself, and lands with the merge.

**Completing a ticket:** `npm run ticket:done -- AR-NNNN --pr <number>` sets the status to Done, records the PR link, ticks the acceptance criteria, moves the ticket to the board's Done section, moves the file to `docs/tickets/done/` (with `git mv`) and fixes every link to it. `npm run check:tickets` fails if a Done ticket is outside `done/` or another status is inside it.

## Format

Every ticket follows [the template](../tickets/TEMPLATE.md):

- **Header:** ID, title, type, epic, status, size (S, M, L), dependencies, canon links.
- **Context:** why the ticket exists.
- **Requirements:** what must be built, precisely, citing canon.
- **Acceptance criteria:** checkable statements; each one is verified before approval.
- **Test plan:** automated tests to write, plus manual steps (Postman requests or browser steps, starting from a scenario where possible).
- **Out of scope:** what this ticket deliberately doesn't do.
- **Notes:** open points, risks, follow-ups.

## Definition of Done

A ticket is Done when:
- every acceptance criterion is met and was checked by the developer;
- tests are written and pass (sim rules in `packages/sim`; seed regression for generators; timers across large gaps; solvability for anything that could trap a player);
- lint, typecheck, test and build pass in CI;
- canon is updated if the ticket changed how the game works, with a decision record when needed;
- glossary terms are used exactly in code and UI;
- a scenario exists if the feature needs one; the Postman collection is updated for API changes;
- features with prose include templates written to [the template guide](writing-templates.md);
- the ticket file and board say Done, the file is in `docs/tickets/done/`, and the PR is squash merged.
