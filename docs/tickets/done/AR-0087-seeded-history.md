# AR-0087 — Seeded history

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Done |
| Size | L |
| Depends on | [AR-0086](AR-0086-enclave-identity.md), [AR-0003](AR-0003-game-time.md) |
| Canon | [0095](../../lore/decisions/0095-life-generation.md) (L5), [0030](../../lore/decisions/0030-living-npc-factions.md) |
| Branch | `feat-ar-0087-seeded-history` |
| PR | [#125](https://github.com/abrown5421/astral-reach/pull/125) |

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
9. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] State at any time is computed without iteration and is the same regardless of query order.
- [x] Territories never overlap at any sampled time.
- [x] Wars have two parties that exist at that time.
- [x] An override hook replaces timeline values in a test.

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

Built with: `life/history.ts`: `seededHistory(galaxySeed, tools, enclaves, placements)`, then `civilizationAt(history, id, at, overrides)` and `galaxyAt(history, at, overrides)`, in game years from the galaxy's start (negative in the past; `yearsSinceStart`, `calendarYear`).
- **Era Curves:** a seeded strength at each 250-year epoch boundary and a seeded peak inside each epoch, eased between; era is `pre-spacefaring`, `rising`, `peak`, `declining` or `collapsed`. Locals took to space 400–2,500 years ago, Powers 2,000–6,000. Every spacefaring Enclave exists at the galaxy's start (the boundary at year 0 is floored at 40).
- **Territory:** the share of its reach (placed systems, or a Power's sectors, home first) its strength holds, so territories never overlap and never enter an arrival system or a starting region.
- **Events:** collapses (a boundary below 20) and recoveries; wars (one chance per epoch for Enclaves whose reaches touch, only while both exist; the stronger by its Era Curve at the end wins, or stalemate; the loser recovers over 60 years; opinions drop while fighting); splits (a faction takes the outer part of its reach as a Splinter, then rejoins before the next epoch's split could begin).
- `historyEvents`, `historyFacts` and `wreckageFacts` give dated facts and the wreckage of past battles and falls.
- **Overrides:** `CivilizationOverrideSchema` (from, until, strength, era, systems, sectors, opinions, end wars) wins over the timeline; only the hook, reactions are E27.
- Each piece comes from its own `('history', key)` stream, memoized per request only, so a state is the same in any query order.
- Tuning `life.history` (Q116). Glossary: Splinter. README updated.
