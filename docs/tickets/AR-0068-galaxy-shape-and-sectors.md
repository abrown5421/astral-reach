# AR-0068 — Galaxy shape and sectors

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0002](done/AR-0002-seed-hierarchy.md), [AR-0004](done/AR-0004-tuning-module.md), [AR-0006](done/AR-0006-generator-version-pinning.md) |
| Canon | [0094](../lore/decisions/0094-galaxy-shape-and-generation.md) (G1, G2), [0004](../lore/decisions/0004-seeded-generation.md) |
| Branch | `feat-ar-0068-galaxy-shape-and-sectors` |
| PR | |

## Context

Everything spatial starts with the galaxy's shape: a disc about 10,000 ly across with arms, a core and voids, divided into a grid of sectors about 1,000 ly on a side (0094).

## Requirements

1. From the galaxy seed, generate the disc's shape: radius, number and twist of spiral arms, core size, and void placement.
2. A **star-density field**: a pure function giving relative star density at any 2D point (dense core and arms, sparse voids, zero outside the disc).
3. The **sector grid**: square cells about 1,000 ly on a side; stable sector IDs from grid coordinates; a list of sectors that intersect the disc.
4. Sector seeds from the galaxy seed and sector ID (AR-0002).
5. Choose the **centers of the 25 starting regions** from the shape alone: spread across the disc with a minimum spacing (about 1,700 ly at default scale), kept out of voids and the densest core. Expose the distance from any point to the nearest center (used for rarity zones and Station placement).
6. Positions are 2D, in light-years from the galaxy center (G2).
7. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
8. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] The same seed gives the same shape, density field and sector list.
- [ ] Different seeds give visibly different shapes (arm count, twist, voids).
- [ ] Density is zero outside the disc and highest in the core and arms.
- [ ] About 80 sectors intersect the disc at default settings.
- [ ] 25 starting-region centers meet the minimum spacing in every tested seed.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Property tests over many seeds for the density field's bounds.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Placing stars (AR-0069).

## Notes

A dev-build image of the density field (rendered in E13's map later) helps tune the look; until then, a test can dump a small text heat map.
