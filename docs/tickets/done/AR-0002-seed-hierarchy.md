# AR-0002 — Seed hierarchy

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | S |
| Depends on | [AR-0001](AR-0001-seeded-rng.md) |
| Canon | [0004](../../lore/decisions/0004-seeded-generation.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 5 |
| Branch | `feat-ar-0002-seed-hierarchy` |
| PR | [#2](https://github.com/abrown5421/astral-reach/pull/2) |

## Context

Generation is hierarchical and on demand: galaxy → sector → system → body, each level seeded from its parent plus a stable identifier, so any system can be generated without its neighbors. Battles, puzzles and timers also need their own independent random streams.

## Requirements

1. Implement an in-house string hash (**cyrb53-style**, public domain) that turns a parent seed plus an identifier into a child seed.
2. Provide `childSeed(parent, id)` and helpers for the canonical levels: `sectorSeed(galaxySeed, sectorId)`, `systemSeed(sectorSeed, systemId)`, `bodySeed(systemSeed, bodyId)`.
3. Provide **named streams**: `streamSeed(parent, kind, id)` for non-spatial uses (for example `battle`, `puzzle`, `timer`), so they never collide with spatial seeds.
4. Seeds are plain serializable values (strings or integers) with a Zod schema.
5. Deriving a child never consumes or changes the parent's RNG sequence.
6. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] The same parent and identifier always give the same child seed (fixtures).
- [x] Siblings get different seeds; a stream seed never equals a spatial seed for the same identifier.
- [x] A body seed can be derived directly from the galaxy seed and the IDs on its path, without generating anything else.
- [x] Seeds round-trip through their Zod schema.

## Test plan

**Automated:**
- Seed regression fixtures for each level and for named streams.
- Collision check over a large set of generated IDs (no duplicates).
- Independence: deriving children doesn't change the parent RNG's output.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- What the IDs of sectors, systems and bodies look like (E07).

## Notes

Keep the hash and the derivation rules documented next to the code: they are part of the generator version (AR-0006).
