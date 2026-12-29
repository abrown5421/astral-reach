# AR-0073 — Regions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0072](AR-0072-body-physics-and-habitability.md) |
| Canon | [0065](../../lore/decisions/0065-the-home-world.md) (10e), [0070](../../lore/decisions/0070-colony-simulation.md), [glossary: Region](../../lore/glossary.md) |
| Branch | `feat-ar-0073-regions` |
| PR | [#111](https://github.com/abrown5421/astral-reach/pull/111) |

## Context

Each world has about 6–12 seeded regions, each with terrain, climate, deposits, native life and hazards. Colonies spread across them and ground battles are fought in them.

## Requirements

1. For each solid body: a region count by size (about 6–12 for planets, fewer for small bodies), each region with an ID, area share, terrain (for example plains, mountains, ice, desert, ocean shelf, caverns), climate (from the body's temperature and the region's latitude band) and hazards.
2. Adjacency between regions, for spreading colonies and moving ground units.
3. Orbital slots for each body (a few each), for stations and platforms.
4. Gas giants have no surface regions; they have orbital slots and atmosphere layers for harvesting.
5. A region's native life is an input from E08; its deposits come from AR-0074.
6. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
7. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Region counts follow size.
- [x] Terrain and climate fit the body's physics.
- [x] Adjacency forms one connected map per body.
- [x] Gas giants have none.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Consistency tests over many bodies.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Plot grids within regions (E21).

## Notes

Regions are generated only when a body is looked at in detail; keep them cheap.

Built with: Built `generateBodyRegions` (`space/regions.ts`). Region centers are a seeded, jittered spiral over the globe, so latitude bands get their fair share; each region has an area share, latitude band, Terrain, temperature and Climate (the body's mean shifted by latitude, evened out by thick air), hazards, and borders its three nearest regions (symmetric, then joined into one connected map). Every body has Orbital Slots; gas and ice giants have three Atmosphere Layers (upper, middle, deep) and no regions; belts and comets have slots only. Defaults where canon is silent: the terrain set (plains, highlands, mountains, desert, ice, wetlands, volcanic, craters, caverns, ocean shelf, ocean), the climate bands (Frozen < 243 K, Cold < 258, Temperate to 313, Hot to 363, Scorching), the hazard set, and every world with a surface keeps at least one land region so founding always has somewhere to land. Native life is an input (defaults to none); deposits come with AR-0074. All numbers are Q115 tuning entries. Glossary: Terrain, Climate, Atmosphere Layer.
