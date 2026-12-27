# AR-0008 — Change overlay

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | M |
| Depends on | [AR-0002](AR-0002-seed-hierarchy.md), [AR-0007](AR-0007-galaxy-state-model.md) |
| Canon | [0004](../../lore/decisions/0004-seeded-generation.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 6 |
| Branch | `feat-ar-0008-change-overlay` |
| PR | [#10](https://github.com/abrown5421/astral-reach/pull/10) |

## Context

Loading any part of the galaxy means generating its base content from the seed and applying stored changes on top. This generic mechanism is what every system relies on.

## Requirements

1. Define a stored **change** record: target entity (a stable path such as sector/system/body IDs), the kind of change, the data, and the sequence number and time it was made.
2. Provide `applyChanges(generated, changes)` that returns the current view of an entity: the generated base with changes applied in sequence order.
3. Provide helpers to record a change into `GalaxyState` and to fetch the changes for one entity efficiently (indexed by entity path).
4. Applying the same changes to the same base always gives the same result; the base is never mutated.
5. Unknown change kinds are a typed error.
6. Test the whole mechanism with a stand-in generator.
7. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] Generated base + recorded changes gives the expected entity in tests.
- [x] Order matters and is by sequence number.
- [x] Only the changes for the requested entity are applied.
- [x] The base object is unchanged after applying.

## Test plan

**Automated:**
- Overlay tests with a stand-in generator: add, modify and remove style changes.
- Purity tests (no mutation).

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- Real change kinds (added by the systems that need them).
- Compacting old changes (only if storage requires it later).

## Notes

Change kinds are a Zod discriminated union that later tickets extend.
