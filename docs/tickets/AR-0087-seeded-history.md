# AR-0087 — Seeded history

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0086](done/AR-0086-enclave-identity.md), [AR-0003](done/AR-0003-game-time.md) |
| Canon | [0095](../lore/decisions/0095-life-generation.md) (L5), [0030](../lore/decisions/0030-living-npc-factions.md) |
| Branch | `feat-ar-0087-seeded-history` |
| PR | |

## Context

Enclaves act on their own: each spacefaring civilization's rise, decline, expansion and wars are a function of the seed and game time, computable at any moment without stepping through time (0030).

## Requirements

1. For each spacefaring Enclave: an **era curve** (rise, peak, decline) over game time.
2. Territory as a function of time: which systems it holds at any game date.
3. A seeded list of **dated events**: wars between NPCs (with outcomes), splits, collapses and recoveries, consistent with era curves and territories.
4. `civilizationAt(enclave, gameTime)` returns its state (strength, territory, relations, active wars) directly.
5. Events in the galaxy's past are available as history facts for text and for Scavenger Clan wreckage.
6. Pre-spacefaring Enclaves are static.
7. A clear seam for overrides: stored player-caused changes win over the timeline (0030); this ticket provides the hook, not the reactions.
8. All numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
9. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] State at any time is computed without iteration and is the same regardless of query order.
- [ ] Territories never overlap at any sampled time.
- [ ] Wars have two parties that exist at that time.
- [ ] An override hook replaces timeline values in a test.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Consistency tests sampled across many game times.
- Performance: computing all Enclaves' state at a time stays within a request budget.

**Manual:**
- None; covered by tests.

## Out of scope

- Reactions to Commanders (E27).

## Notes

Closed-form here means each query computes from seeds and time; caching between requests isn't allowed (rule 4).
