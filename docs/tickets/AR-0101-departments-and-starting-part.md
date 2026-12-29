# AR-0101 — Departments and their starting part

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0092](done/AR-0092-commander-and-starting-state.md) |
| Canon | [0023](../lore/decisions/0023-departments.md), [0024](../lore/decisions/0024-additional-departments.md), [0045](../lore/decisions/0045-ship-to-civilization.md), [0097](../lore/decisions/0097-department-details.md) (D1), [departments](../lore/mechanics/departments.md) |
| Branch | `feat-ar-0101-departments-and-starting-part` |
| PR | |

## Context

The Commander acts through departments. Nine exist at the start; Farming and Logistics join at founding; Genetics at a later milestone.

## Requirements

1. A department schema in the Commander's state: ID, unlocked flag, level (1–5), task slots, queue, crew count, head (or Deputy).
2. The nine starting departments: **Engineering, Science, Medical, Telemetry, Admin, Communications, Mining and Refining, Tactical, Hunting**. **Farming, Logistics and Genetics** are registered but locked until their unlocks (E20, E22, E32).
3. A starting-state part (AR-0092) that adds the departments with the **90 crew** split by the default plus small seeded variation (D1), and a seeded head for each.
4. A view part (AR-0019) showing the Commander's departments.
5. Glossary names exactly.
6. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] A new Commander has nine unlocked departments with 90 crew in total and a head each.
- [ ] Locked departments exist but can't run tasks.
- [ ] The split varies slightly by seed.

## Test plan

**Automated:**
- Sim tests for the starting part.

**Manual:**
- None; covered by tests.

## Out of scope

- Tasks (AR-0102).

## Notes

Department names are glossary terms; never abbreviate them in code identifiers in ways that drift.
