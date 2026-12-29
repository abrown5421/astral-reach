# AR-0088 — Nutrillium-Bonded Species

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0083](done/AR-0083-species-from-physics.md), [AR-0085](done/AR-0085-civilization-placement.md) |
| Canon | [0064](../lore/decisions/0064-nutrillium-hybrids.md) |
| Branch | `feat-ar-0088-nutrillium-bonded-species` |
| PR | |

## Context

Nutrillium hybrids need a sample from a rare Nutrillium-Bonded Species: life that evolved around rich Nutrillium deposits. Only a few exist per galaxy, in dangerous places or held by Interstellar Powers (0064).

## Requirements

1. Place a few Nutrillium-Bonded Species per galaxy, each near a rich Nutrillium deposit (AR-0074), in a dangerous place (hostile UL, hazards) or inside an Interstellar Power's territory.
2. Mark them with a flag and genome inputs for E32.
3. Never in a starting region.
4. All numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
5. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] The count is within range for every tested seed.
- [ ] Each sits near a rich deposit and in a dangerous or held place.
- [ ] None in starting regions.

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
