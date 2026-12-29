# AR-0082 — Biospheres

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0081](AR-0081-life-trait-model.md), [AR-0073](AR-0073-regions.md) |
| Canon | [0095](../../lore/decisions/0095-life-generation.md) (L1, L4), [0065](../../lore/decisions/0065-the-home-world.md) (10a), [life and civilizations](../../lore/world/life-and-civilizations.md) |
| Branch | `feat-ar-0082-biospheres` |
| PR | [#120](https://github.com/abrown5421/astral-reach/pull/120) |

## Context

Whether a world has life, and how much, comes from its physics. Life is also the sixth habitability factor.

## Requirements

1. For each body, on demand: whether it has life (about 10–15% of worlds overall, weighted by physics), and a **richness** level.
2. Supply the **native life** factor to the habitability calculation (AR-0072), replacing its default.
3. How many species live on the body and in each region, by richness and region conditions.
4. Space-dwelling UL (fauna in belts, rings or gas giant atmospheres) where conditions allow.
5. All numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
6. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Life rates match targets across many bodies.
- [x] The native-life factor flows into habitability.
- [x] Barren worlds (no atmosphere, extreme radiation) rarely hold life except hardy or exotic kinds.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Rate tests over many bodies.

**Manual:**
- None; covered by tests.

## Out of scope

- The species themselves (AR-0083).

## Notes

Arrival systems may have no life at all ("every start differs").

Built with: `life/biosphere.ts`: `generateBiosphere(systemSeed, tools, body, conditions)` gives a body's biosphere from its physics, using its own `('life', 'biosphere')` stream:
- **surface life:** Biosphere Richness, a Biochemistry set by the mean temperature, whether the life is hardy, a species count and habitats;
- **space life:** UL in a giant's atmosphere, a belt or a planet's rings.

About 13% of worlds bear life. Airless worlds hold only hardy microbes, under frozen water or, rarely, in rock. Fiercely irradiated worlds hold only energy life. Neither is ever richer than Sparse.

`generateBodyPhysics` now takes the native-life factor from the biosphere by default; the callback receives the body and its conditions. Richness ratings are Microbial and Sparse Ideal, the rest Habitable. `regionSpeciesCounts` spreads species over regions by Terrain and distance from the chemistry's temperature band, and `generateBodyRegions` sets each region's native life from it. `layerSpeciesCounts` puts giant fauna in the upper and middle layers.

The numbers are `tuning.life` entries (Q116). The glossary gained Biosphere. The v1 fixture was refreshed, since no real galaxy exists; three hashes changed and start layouts didn't move. A 100-galaxy sweep held every invariant.
