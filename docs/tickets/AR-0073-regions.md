# AR-0073 — Regions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0072](done/AR-0072-body-physics-and-habitability.md) |
| Canon | [0065](../lore/decisions/0065-the-home-world.md) (10e), [0070](../lore/decisions/0070-colony-simulation.md), [glossary: Region](../lore/glossary.md) |
| Branch | `feat-ar-0073-regions` |
| PR | |

## Context

Each world has about 6–12 seeded regions, each with terrain, climate, deposits, native life and hazards. Colonies spread across them and ground battles are fought in them.

## Requirements

1. For each solid body: a region count by size (about 6–12 for planets, fewer for small bodies), each region with an ID, area share, terrain (for example plains, mountains, ice, desert, ocean shelf, caverns), climate (from the body's temperature and the region's latitude band) and hazards.
2. Adjacency between regions, for spreading colonies and moving ground units.
3. Orbital slots for each body (a few each), for stations and platforms.
4. Gas giants have no surface regions; they have orbital slots and atmosphere layers for harvesting.
5. A region's native life is an input from E08; its deposits come from AR-0074.
6. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
7. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] Region counts follow size.
- [ ] Terrain and climate fit the body's physics.
- [ ] Adjacency forms one connected map per body.
- [ ] Gas giants have none.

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
