# AR-0001 — Seeded RNG

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | M |
| Depends on | none |
| Canon | [0004](../../lore/decisions/0004-seeded-generation.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 5 |
| Branch | `feat-ar-0001-seeded-rng` |
| PR | [#1](https://github.com/abrown5421/astral-reach/pull/1) |

## Context

Every generator, timer outcome, battle and puzzle draws randomness from a seed. Canon forbids `Math.random()` and third-party RNGs, so the sim needs its own deterministic generator before anything else can be built.

## Requirements

1. Implement an in-house seeded pseudo-random generator in `packages/sim` using **sfc32** (public domain), seeded from a 128-bit state.
2. Expose an `Rng` interface: `nextFloat()` in [0, 1), `nextInt(min, max)` inclusive, `chance(p)`, `pick(array)`, `weightedPick(items, weight)`, `shuffle(array)` (returns a new array) and `range(min, max)` for floats.
3. Construct an `Rng` from a seed value (see AR-0002 for derivation); the same seed always yields the same sequence on every platform.
4. Guard inputs: empty arrays, `min > max`, non-finite or negative weights, and an all-zero weight list throw typed errors.
5. No global or shared state: each `Rng` is an independent instance.
6. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] The same seed produces the same first 1,000 values, checked against stored fixtures.
- [x] Different seeds produce different sequences.
- [x] `nextInt` and `weightedPick` stay within bounds and respect weights (statistical check over a large fixed sample with a tolerance).
- [x] Invalid inputs throw the documented errors.
- [x] No use of `Math.random`, `Date` or any dependency besides Zod.

## Test plan

**Automated:**
- Seed regression: known seeds → stored fixture sequences for each method.
- Distribution checks over a fixed-seed sample of 100,000 draws.
- Edge-case tests for every guarded input.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- Deriving seeds from identifiers (AR-0002).
- Noise functions or other generation helpers (added with the generators that need them, E07).

## Notes

sfc32 is chosen for speed, quality and simple 32-bit integer math that behaves the same in every JavaScript engine. Document the algorithm and its test vectors in the module. Changing the algorithm later is a generator version change (AR-0006).
