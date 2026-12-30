# AR-0111 — Civilization measures

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0101](done/AR-0101-departments-and-starting-part.md) |
| Canon | [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md) (M1), [0066](../lore/decisions/0066-milestones.md) |
| Branch | `feat-ar-0111-civilization-measures` |
| PR | |

## Context

Milestone criteria read a small set of measures about a Commander's civilization. Most systems they measure arrive in later epics.

## Requirements

1. Pure functions over a Commander's state: **population** (awake crew, colonists, soldiers, integrated conquered peoples; not cryo), **holdings**, **systems with holdings**, **sectors with holdings**, **holdings in the best single sector**, **farthest holding from the capital** (ly), **structures weighted by Mark**, **structures on the home world** (and how many at Mark II+), **departments at level L or higher**, **Influence Partners** and **Interstellar Power partners at a minimum tier**, and flags for **arrival system mapped**, **home world founded**, **first wave awake**, **first harvest**.
2. Each measure reads through a small provider interface; providers for systems not built yet return 0 or false. Later epics (E13, E16, E20, E21, E24, E28) register real providers.
3. Influence Partners count each partner once, whichever way it qualifies (0098 M1).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Each measure returns the expected value on fixture states.
- [ ] A partner who qualifies in several ways counts once.
- [ ] Cryo passengers don't count as population.

## Test plan

**Automated:**
- Sim tests per measure.

**Manual:**
- None; covered by tests.

## Out of scope

- The systems being measured (their epics).

## Notes

Measures are also useful for the while-you-were-away report and the Chronicle; keep them public functions.
