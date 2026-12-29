# AR-0088 — Nutrillium-Bonded Species

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Done |
| Size | S |
| Depends on | [AR-0083](AR-0083-species-from-physics.md), [AR-0085](AR-0085-civilization-placement.md) |
| Canon | [0064](../../lore/decisions/0064-nutrillium-hybrids.md) |
| Branch | `feat-ar-0088-nutrillium-bonded-species` |
| PR | [#126](https://github.com/abrown5421/astral-reach/pull/126) |

## Context

Nutrillium hybrids need a sample from a rare Nutrillium-Bonded Species: life that evolved around rich Nutrillium deposits. Only a few exist per galaxy, in dangerous places or held by Interstellar Powers (0064).

## Requirements

1. Place a few Nutrillium-Bonded Species per galaxy, each near a rich Nutrillium deposit (AR-0074), in a dangerous place (hostile UL, hazards) or inside an Interstellar Power's territory.
2. Mark them with a flag and genome inputs for E32.
3. Never in a starting region.
4. All numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
5. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] The count is within range for every tested seed.
- [x] Each sits near a rich deposit and in a dangerous or held place.
- [x] None in starting regions.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Placement tests over many seeds.

**Manual:**
- None; covered by tests.

## Out of scope

- Hybrids themselves (E32).

## Notes

Keep them hard to reach: they're a late-game prize.

Built with: `life/bonded.ts`: `placeBondedSpecies(galaxySeed, tools, galaxy, placements)` places 3–6 Nutrillium-Bonded Species per galaxy from its own `('life', 'bonded')` stream.
- Each is a wild surface species, seeded pick, on a world holding a rich Nutrillium ore deposit (AR-0074). Enclave home worlds are never chosen.
- Every one lies at least 600 ly from every start, so never in a starting region or arrival system.
- About 40% lie inside an Interstellar Power's sectors. Each slot's kind is decided first and falls back to the other kind if nothing is found. The rest lie in dangerous places: hostile UL with Threat ≥ 55 on the world, or surface radiation ≥ 4.
- Species gained `nutrilliumBonded` and `genome.nutrilliumAffinity` (0 unless bonded). `generateBodySpecies` takes `bondedSpeciesIds` (`bondedSpeciesOn(bonded, systemId, bodyId)`; body IDs repeat across systems) and sets them from a separate `species-bonded` stream, so no other species changes. The species snapshot was updated for the two new fields only.
- Placement takes about 0.02–1 s per galaxy. Tuning `life.bonded` (Q116). README updated.
