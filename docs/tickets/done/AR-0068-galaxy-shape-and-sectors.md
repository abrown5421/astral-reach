# AR-0068 — Galaxy shape and sectors

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0002](AR-0002-seed-hierarchy.md), [AR-0004](AR-0004-tuning-module.md), [AR-0006](AR-0006-generator-version-pinning.md) |
| Canon | [0094](../../lore/decisions/0094-galaxy-shape-and-generation.md) (G1, G2), [0004](../../lore/decisions/0004-seeded-generation.md) |
| Branch | `feat-ar-0068-galaxy-shape-and-sectors` |
| PR | [#106](https://github.com/abrown5421/astral-reach/pull/106) |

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
8. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] The same seed gives the same shape, density field and sector list.
- [x] Different seeds give visibly different shapes (arm count, twist, voids).
- [x] Density is zero outside the disc and highest in the core and arms.
- [x] About 80 sectors intersect the disc at default settings.
- [x] 25 starting-region centers meet the minimum spacing in every tested seed.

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

Built with: New `packages/sim/src/space/`.

- **Shape:** `generateGalaxyShape(galaxySeed, tools)` gives a seeded radius (5,000 ly ± 6%), 2–5 spiral arms with a seeded twist, a core of 8–13% of the radius, and 3–6 voids.
- **Starting-region centers:** the 25 centers are generated from the shape (farthest-point picks, a relaxation, then a local search on the closest pair) inside the ring between 1.6 core radii and 94% of the radius. Voids are placed after them, clear of every center.
- **Spacing:** across 300 tested seeds the closest pair of centers is at least 1,713 ly apart (minimum 1,700). A galaxy takes about 5 ms.
- **Density:** `starDensity` is 0 outside the disc and 1 at the center. Arms sit above the inter-arm floor (0.3), the rim fades over the outer 15%, and voids remove 85% at their center.
- **Sectors:** the grid uses stable `s-<column>-<row>` IDs over the largest allowed radius. About 80 cells have their center in the disc (65–95 across seeds); 88–112 overlap it, counting the rim's partial cells, which `sectorsInDisc` returns so every star has a sector.
- **Tuning:** the numbers are `tuning.generation` entries tagged Q115. I widened the start ring from the first guess (0.9 of the radius, 1.8 core radii), because 25 centers 1,700 ly apart is near the packing limit for the smallest galaxies.
- **Determinism:** the math uses `Math` transcendentals (V8's fdlibm, the same on every platform for a Node version); fixtures round their numbers.
