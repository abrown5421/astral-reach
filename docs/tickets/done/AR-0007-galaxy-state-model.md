# AR-0007 — Galaxy state model

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | M |
| Depends on | [AR-0005](AR-0005-versioned-documents-and-migrations.md) |
| Canon | [0004](../../lore/decisions/0004-seeded-generation.md), [0002](../../lore/decisions/0002-time-model.md), [0031](../../lore/decisions/0031-hosting.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 6, 8, 9, 11 |
| Branch | `feat-ar-0007-galaxy-state-model` |
| PR | [#9](https://github.com/abrown5421/astral-reach/pull/9) |

## Context

The sim needs one root description of a galaxy's stored state: what the API loads, advances, changes and saves.

## Requirements

1. Define the root `GalaxyState` Zod schema extending the versioned base (AR-0005): galaxy ID, seed, generator version, creation time, a **state version** number for optimistic concurrency, the Commanders in the galaxy (placeholder shape), stored changes (shape from AR-0008), pending timers (shape from AR-0010) and a monotonic sequence counter for IDs and tie-breaking.
2. Hold only player-caused changes and state that can't be generated (architecture rule 6); generated content is never stored.
3. Provide `createGalaxyState(seed, generatorVersion, now)` returning a valid empty state.
4. Provide deterministic ID generation from the sequence counter (no random IDs).
5. The state is plain serializable data (no classes, functions or Dates; timestamps are integers).
6. Types come from `z.infer`.
7. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] A new state validates against the schema and round-trips through JSON unchanged.
- [x] IDs are deterministic: the same sequence of operations gives the same IDs.
- [x] No generated content appears in the schema.
- [x] The state version starts at 0 and is present for the API to use.

## Test plan

**Automated:**
- Schema and round-trip tests.
- Deterministic ID tests.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- Saving and loading from MongoDB, and incrementing the state version on save (E02).
- The real Commander shape (later epics extend it).

## Notes

Split storage (for example chat or battle logs in their own collections) is decided in E02 and later epics; this schema is the core galaxy document.
