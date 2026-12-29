# AR-0076 — Starting regions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0069](AR-0069-star-placement.md), [AR-0074](AR-0074-deposits.md) |
| Canon | [0009](../../lore/decisions/0009-galaxy-lifecycle-and-encounters.md) (3), [0007](../../lore/decisions/0007-galaxy-capacity.md), [0094](../../lore/decisions/0094-galaxy-shape-and-generation.md), [galaxy lifecycle](../../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0076-starting-regions` |
| PR | [#114](https://github.com/abrown5421/astral-reach/pull/114) |

## Context

Each galaxy reserves 25 widely spaced starting regions so the arrival and nearby-systems stages are pure PVE, and contact comes at sector scale (0009).

## Requirements

1. Take the 25 starting-region centers chosen from the galaxy shape (AR-0068).
2. Around each center, choose an **arrival system**: a star with a suitable planetary system, checked against AR-0077's guarantees before acceptance (the choice may try candidates in seeded order).
3. Each starting region gets a stable index (1–25) used when Commanders are placed (E09).
4. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
5. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] 25 regions with minimum spacing in every tested seed.
- [x] Every arrival system passes AR-0077's checks.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Spacing tests over many seeds.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Placing Commanders into regions (E09).

## Notes

Region centers come from the shape (AR-0068), so deposits can use rarity zones before arrival systems are chosen; this keeps the dependencies one-way.

Built with: Built `generateStartingRegions` (`space/starts.ts`): each of the shape's 25 centers gets an index (1–25) and an arrival system, tried nearest the center first out to 100, 250, 500 and then 800 ly. A candidate is accepted only when what no top-up can fix holds (`arrivalProblems`): a main-sequence star without high radiation, a body with a surface, another system within stage-one range (15 ly, settled by 0056), and a Habitable-or-better home world candidate within that range (best tier, then nearest). An `accept` hook lets AR-0077 add its guarantee checks; deposit shortfalls are left to its top-ups. Also `generateSystemDetail` (seed, stars, bodies and physics together) and `bestWorld`. Over six sample galaxies arrival systems sit 140–195 ly from their centers on average (499 at most) and generation takes about 0.4–0.8 s per galaxy. Defaults where canon is silent: the acceptance checks for the star and a landing body, nearest-first order, the search radii.
