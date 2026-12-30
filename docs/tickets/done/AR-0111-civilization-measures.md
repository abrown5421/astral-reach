# AR-0111 — Civilization measures

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Done |
| Size | M |
| Depends on | [AR-0101](AR-0101-departments-and-starting-part.md) |
| Canon | [0098](../../lore/decisions/0098-milestone-numbers-and-the-translocator.md) (M1), [0066](../../lore/decisions/0066-milestones.md) |
| Branch | `feat-ar-0111-civilization-measures` |
| PR | [#165](https://github.com/abrown5421/astral-reach/pull/165) |

## Context

Milestone criteria read a small set of measures about a Commander's civilization. Most systems they measure arrive in later epics.

## Requirements

1. Pure functions over a Commander's state: **population** (awake crew, colonists, soldiers, integrated conquered peoples; not cryo), **holdings**, **systems with holdings**, **sectors with holdings**, **holdings in the best single sector**, **farthest holding from the capital** (ly), **structures weighted by Mark**, **structures on the home world** (and how many at Mark II+), **departments at level L or higher**, **Influence Partners** and **Interstellar Power partners at a minimum tier**, and flags for **arrival system mapped**, **home world founded**, **first wave awake**, **first harvest**.
2. Each measure reads through a small provider interface; providers for systems not built yet return 0 or false. Later epics (E13, E16, E20, E21, E24, E28) register real providers.
3. Influence Partners count each partner once, whichever way it qualifies (0098 M1).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Each measure returns the expected value on fixture states.
- [x] A partner who qualifies in several ways counts once.
- [x] Cryo passengers don't count as population.

## Test plan

**Automated:**
- Sim tests per measure.

**Manual:**
- None; covered by tests.

## Out of scope

- The systems being measured (their epics).

## Notes

Measures are also useful for the while-you-were-away report and the Chronicle; keep them public functions.

Built with: `packages/sim/src/milestones/measures.ts`: `civilizationMeasures(state, commanderId, providers)` gives every measure the milestone criteria read: population, holdings, systems and sectors with holdings, systems in the best single sector, the farthest holding from the capital (ly), structures weighted by Mark, structures on the home world at a minimum Mark, departments at a level or higher, Influence Partners, Interstellar Power partners at a minimum favor tier, and the flags (started, arrival system mapped, home world founded, first wave awake, first harvest). `criterionValue`, `criterionTarget` and `criterionMet` evaluate one criterion, for the engine (AR-0112) and the panel's progress (AR-0116).

Each measure reads through `MeasureProviders`: lists of sources that add up (population, holdings, structures, partners), a home source, and flag sources (true if any says so). `withProviders` lets later epics (E13, E16, E20, E21, E24, E28) append theirs. Today the defaults give the start, crew and departments. Everything else gives 0 or false.

Rules: population is awake people only. Today that is crew in departments, crew in transfer and the Department Heads; cryo never counts. Holdings don't include the home world, but systems and sectors with holdings count the home system and home sector once it's founded. Locked departments never count. An Influence Partner is an Enclave at Friendly or better, or anyone with an alliance or standing trade agreement. Each partner counts once even when several sources report it, with their facts merged.
