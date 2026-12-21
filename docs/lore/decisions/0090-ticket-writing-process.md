# 0090 — How the first batch of tickets is written

Status: Accepted, amended by [0101](0101-finishing-the-tickets-and-defaults.md)
Date: 2026-12-21
Area: Process
Builds on: [0076](0076-version-control-and-ticketing.md), [0051](0051-dev-workflow-and-testing.md)

## Context
[0076](0076-version-control-and-ticketing.md) set the ticket format, numbering, epics and board, and requires every ticket to be written before any code. With about 90 decisions, the first batch is likely 200–350 tickets. The lore was built through numbered questions with recommendations; the tickets need a process that keeps that rhythm without turning every ticket into a question.

## Decision

### Four passes
1. **Epic map** (Q&A): every epic with its goal, the canon it covers and its place in the build order. Build order decides what's built first; it doesn't cut scope.
2. **Ticket outlines, one epic at a time** (Q&A): one line per ticket (title, type, size, dependencies). The developer cuts, merges, splits or reorders; numbers are assigned on approval.
3. **Full tickets** (review): written from the template, every requirement citing canon. Only gaps (canon silent or ambiguous) come back as numbered questions; a design gap gets a decision record first.
4. **Checks** (after each epic and at the end): every ticket links to canon; every dependency exists and there are no cycles; the board matches the files; every accepted decision is covered by at least one ticket (a decision-to-ticket coverage list).

### Ground rules
- **T1. Size:** one ticket is one reviewable PR, at most about a day of work (size L). Larger work is split, or planned as stacked PRs up front.
- **T2. Numbers:** tickets use provisional starting values kept in one tuning module in `packages/sim`, each tagged with its numbers question. Those questions stay open and are resolved in playtesting through tuning tickets. Exceptions: milestone numbers (Q96) and favor numbers (Q57) are settled Q&A-style when their epic is reached, because many systems depend on them.
- **T3. Pre-loop setup isn't ticketed:** the Nx scaffold, git hooks, CI and the initial commit happen before the loop ([0076](0076-version-control-and-ticketing.md)) and are tracked as a checklist on the board. AR-0001 is the first code after the initial commit.
- **T4. Pace:** one epic per session (outline, full tickets, checks). The board tracks progress so work can stop and resume between sessions.

## Alternatives considered
- **One question per ticket:** far too slow at this volume.
- **Writing every ticket in one go:** buries the developer in review and hides judgment calls.
- **Settling every numbers question first:** many numbers are better found in playtesting.

## Consequences
- [procedures/tickets.md](../../procedures/tickets.md) gains a section on writing the first batch.
- The board gains a pre-loop checklist and an epic table filled in Pass 1.
