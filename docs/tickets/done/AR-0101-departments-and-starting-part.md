# AR-0101 — Departments and their starting part

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Done |
| Size | M |
| Depends on | [AR-0092](AR-0092-commander-and-starting-state.md) |
| Canon | [0023](../../lore/decisions/0023-departments.md), [0024](../../lore/decisions/0024-additional-departments.md), [0045](../../lore/decisions/0045-ship-to-civilization.md), [0097](../../lore/decisions/0097-department-details.md) (D1), [departments](../../lore/mechanics/departments.md) |
| Branch | `feat-ar-0101-departments-and-starting-part` |
| PR | [#155](https://github.com/abrown5421/astral-reach/pull/155) |

## Context

The Commander acts through departments. Nine exist at the start; Farming and Logistics join at founding; Genetics at a later milestone.

## Requirements

1. A department schema in the Commander's state: ID, unlocked flag, level (1–5), task slots, queue, crew count, head (or Deputy).
2. The nine starting departments: **Engineering, Science, Medical, Telemetry, Admin, Communications, Mining and Refining, Tactical, Hunting**. **Farming, Logistics and Genetics** are registered but locked until their unlocks (E20, E22, E32).
3. A starting-state part (AR-0092) that adds the departments with the **90 crew** split by the default plus small seeded variation (D1), and a seeded head for each.
4. A view part (AR-0019) showing the Commander's departments.
5. Glossary names exactly.
6. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] A new Commander has nine unlocked departments with 90 crew in total and a head each.
- [x] Locked departments exist but can't run tasks.
- [x] The split varies slightly by seed.

## Test plan

**Automated:**
- Sim tests for the starting part.

**Manual:**
- None; covered by tests.

## Out of scope

- Tasks (AR-0102).

## Notes

Department names are glossary terms; never abbreviate them in code identifiers in ways that drift.

Built with: `packages/sim/src/departments/`: the 12 departments under glossary names (nine starting ones unlocked; Farming, Logistics and Genetics locked with no crew or head), a schema per department (unlocked, level 1–5, crew, head or null for a Deputy), and the `departments` starting part: the tuned default split of the 90 crew (Q118: Engineering 14, Science 12, Medical 8, Telemetry 8, Admin 10, Communications 6, Mining and Refining 14, Tactical 10, Hunting 8) moved by 4 seeded one-crew moves within ±2 of each default, and a seeded head per starting department aged 35–60 game years. Galaxy document v7 stores each Commander's departments; the 6 → 7 migration gives existing Commanders exactly what a new one gets (the same stream from the Commander's seed). New `departments` view part (contract `DepartmentsPartSchema`): every department in order with crew, level and the head's age, plus the crew total. Tasks come with AR-0102, so "locked departments can't run tasks" is enforced there; here they are stored locked. Walk: loaded fresh-start into the local API and read the view (90 crew, nine heads, three locked departments); read a stored v6 galaxy with 14 Commanders through the dev state route, migrated to v7 with 90 crew and nine heads each.
