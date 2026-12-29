# AR-0090 — Life invariants and generator v1

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E08 Life and civilization generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0084](AR-0084-populations.md), [AR-0087](AR-0087-seeded-history.md), [AR-0088](AR-0088-nutrillium-bonded-species.md), [AR-0079](AR-0079-generator-version-1.md) |
| Canon | [0032](../../lore/decisions/0032-life-layers-and-enclaves.md) (never generate), [0095](../../lore/decisions/0095-life-generation.md) (L6), [0061](../../lore/decisions/0061-no-unwinnable-states.md), [0051](../../lore/decisions/0051-dev-workflow-and-testing.md) |
| Branch | `test-ar-0090-life-invariants-and-generator-v1` |
| PR | [#128](https://github.com/abrown5421/astral-reach/pull/128) |

## Context

Generation must never produce a galaxy with no Enclaves, all-hostile or all-friendly life, or all-neutral UL; and the starting-region limits must always hold.

## Requirements

1. Galaxy-level invariant checks: at least one Enclave; life is neither all hostile nor all friendly; UL is not all neutral; L6 limits; the arrival hostile-UL cap.
2. If a seed would break an invariant, adjust deterministically (for example re-roll a disposition with a fixed fallback stream) so every seed passes.
3. Add life generation to generator version 1 (AR-0079) with fixtures, before any real galaxy exists.
4. Add these checks to the solvability sweep (AR-0080).

## Acceptance criteria

- [x] Every seed in the CI set passes every invariant.
- [x] Generator v1 fixtures include life.
- [x] The large sweep passes on demand.

## Test plan

**Automated:**
- Invariant and fixture tests.

**Manual:**
- Run the large sweep once and record the result in the PR.

## Out of scope

- Scenario worst cases (E35).

## Notes

Galaxy-level checks need the whole galaxy's Enclave list, which is cheap; species-level checks sample bodies.

Built with: `life/galaxy-life.ts`: generator v1 now has `life.galaxy(galaxySeed, galaxy)`. It returns a `GalaxyLife` (placements, Enclaves, history, Bonded Species), with each part built once on first use, plus `problems(samples)`.
- **Invariants:**
  - at least one Enclave;
  - Enclaves not all Hostile or all Friendly (disposition below 35 or above 65);
  - L6: no spacefaring territory in an arrival system or starting region, at placement and in history at the start, and no Power sector touching a starting region;
  - the arrival hostile-UL cap, checked by populations in every arrival system;
  - Bonded Species in range and far from starts;
  - sampled UL not all one Disposition.
- **Adjustments:**
  - `balanceDispositions` moves one Enclave, picked from a fixed `disposition-fallback` stream, to 70 or 25 when a seed would make them all one stance;
  - `placeEnclaves` places one pre-spacefaring people at the home world nearest the galaxy's center if its search placed none.
  - UL Disposition comes from per-body rolls, so it's guarded by the sampled check rather than adjusted.
- `galaxyProblems` runs the life checks on the same samples, so the CI solvability test and `npm run sweep:galaxies` cover life.
- The generator v1 fixture gained `life` (Enclave counts, types, first archetypes, hashes of placements and Enclaves, history events over the last 3,000 years, Bonded Species). Space fingerprints are unchanged.
- **Large sweep:** "Generator v1: 200 galaxies, 200 sampled systems each, 711 s. Every invariant held."
- Tuning `life.invariants` and `life.enclaves.fallbackSystems` (Q116).
