# 0097 — Department details

Status: Accepted
Date: 2026-12-21
Area: Design
Completes: [0055](0055-department-mechanics.md) (starting crew, cancelling, heads lost offline)
Related: [0054](0054-exploring-a-system.md), [0061](0061-no-unwinnable-states.md), [0062](0062-no-win-audit-floors.md)

## Context
[0055](0055-department-mechanics.md) set task slots, queues, heads, crew transfers, levels, the duration formula and joint tasks. Planning E10 found three small gaps: how the 90 crew ([0054](0054-exploring-a-system.md)) start out, what cancelling a task costs, and what happens when a head is lost while the Commander is offline.

## Decision
- **D1. Starting crew:** a sensible default split across the nine starting departments, with small seeded variation per Commander. The Commander can reassign from the start; transfers always take time.
- **D2. Cancelling:** removing a queued task is free. Cancelling a running task loses the time spent but **refunds its inputs in full**, so experimenting stays cheap and nothing strands a player (design rule 11).
- **D3. A head lost while offline:** a **Deputy** (a stand-in with no benefit or drawback) runs the department until the Commander chooses 1 of the 3 candidates. The game never chooses for them.
- **D4.** Numbers are provisional and tracked as **Q118**.

## Alternatives considered
- **All crew unassigned at the start:** a chore before the first real decision.
- **Partial refunds on cancel:** punishes experimenting for little gain; time is already the cost.
- **Standing orders pick a new head:** removes a choice that's meant to matter.

## Consequences
- New numbers question **Q118**.
- New term: Deputy.
