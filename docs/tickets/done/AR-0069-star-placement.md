# AR-0069 — Star placement

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | L |
| Depends on | [AR-0068](AR-0068-galaxy-shape-and-sectors.md) |
| Canon | [0094](../../lore/decisions/0094-galaxy-shape-and-generation.md) (G1, G2), [0004](../../lore/decisions/0004-seeded-generation.md) |
| Branch | `feat-ar-0069-star-placement` |
| PR | [#107](https://github.com/abrown5421/astral-reach/pull/107) |

## Context

Stars are placed lazily: a sector, or a small part of one, can be generated without generating its neighbors (0004). Every later system needs this, especially the "systems within this radius" query for jump ranges.

## Requirements

1. Split each sector into fixed **sub-cells** (for example 50 ly on a side) with their own seeds.
2. Place stars in each sub-cell by the density field (AR-0068), with spacing that gives about 5–10 ly between neighbors in the arms and sparser elsewhere, and no two stars closer than a minimum distance, **including across sub-cell and sector borders** (use a deterministic rule that only consults neighboring cells' seeds).
3. Stable **system IDs** derived from sector, sub-cell and index.
4. Queries: list systems in a sub-cell or sector; `systemsWithin(point, radius)` touching only the cells that overlap the circle; nearest systems to a point.
5. Performance: a 250 ly radius query stays within a request budget (recorded in the test).
6. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
7. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Placement is deterministic and independent of the order cells are generated in.
- [x] Spacing rules hold across borders.
- [x] Radius queries return exactly the systems a brute-force scan would.
- [x] The performance budget holds.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Order-independence tests (generate cells in different orders).
- Brute-force comparison for queries on small areas.
- A performance test.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- What each star is (AR-0070).

## Notes

Order-independence is the hard part: never let one cell's result depend on whether a neighbor was generated first.

Built with: Built `createStarField` in `packages/sim/src/space/stars.ts`. Stars are placed lazily by 50 ly sub-cells: each sub-cell draws 14 candidates from its own seed, keeps each with probability equal to the star density, and a seeded priority drops any candidate with a higher-priority candidate within 2.5 ly, across sub-cell and sector borders. Neighbors' candidates are regenerated, never their stars, so results don't depend on generation order. IDs are `<sectorId>:<column>-<row>:<index>`. Measured: mean nearest neighbor about 7.5 ly at peak density, 14–28 ly in sparse areas; a cold 250 ly query at the core takes about 5 ms for about 1,000 stars (budget 100 ms). New tuning entries `subCellSize`, `starsPerSubCellAtPeak`, `minStarSpacing` (Q115).
