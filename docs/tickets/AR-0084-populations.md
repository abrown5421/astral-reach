# AR-0084 — Populations

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0083](done/AR-0083-species-from-physics.md) |
| Canon | [0095](../lore/decisions/0095-life-generation.md) (L6), [0032](../lore/decisions/0032-life-layers-and-enclaves.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `feat-ar-0084-populations` |
| PR | |

## Context

Populations place species in regions with baseline sizes. In arrival systems, hostile UL is capped so it can hurt but never trap a player.

## Requirements

1. For each region with life: populations (species, baseline size, territory) and a simple food chain (who eats whom), as seeded baseline state.
2. Space-dwelling populations in belts, rings and atmospheres.
3. **Arrival-system cap:** hostile UL threat in the arrival system stays below a tuned maximum.
4. Population changes from play (hunting, extermination) are stored changes, not part of this ticket.
5. All numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
6. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] Populations exist where biospheres do.
- [ ] Food chains are consistent (predators have prey).
- [ ] The arrival-system hostile cap holds for every tested seed.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Cap tests over many seeds.

**Manual:**
- None; covered by tests.

## Out of scope

- Hunting (E16), extinction (E32).

## Notes

Keep populations coarse; the game needs presence and threat, not ecology simulation.
