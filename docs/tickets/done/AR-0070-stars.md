# AR-0070 — Stars

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0069](AR-0069-star-placement.md) |
| Canon | [0094](../../lore/decisions/0094-galaxy-shape-and-generation.md) (G3), [0004](../../lore/decisions/0004-seeded-generation.md), [glossary: System](../../lore/glossary.md) |
| Branch | `feat-ar-0070-stars` |
| PR | [#108](https://github.com/abrown5421/astral-reach/pull/108) |

## Context

A system is one or more stars and their bodies. The star sets the physics of everything around it (0094 G3).

## Requirements

1. For each system, from its seed: the main star's class (realistic proportions, mostly small cool stars), mass, radius, brightness, temperature and color.
2. Binary and occasional triple systems, with the companion's properties and separation.
3. Rare objects in small numbers: white dwarfs, neutron stars, and others listed in the tuning module, each with flags that later systems can use (for example high radiation).
4. A habitable-zone band computed from brightness, for body generation.
5. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
6. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Class proportions over many seeds match the tuning targets within tolerance.
- [x] Physical values are consistent (brightness from mass and class).
- [x] Binaries and rare objects appear at their target rates.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Statistical tests over many systems.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Planets (AR-0071).

## Notes

Keep star classes to a small, readable set; the UI shows them as types players can learn.

Built with: Built `generateSystemStars` in `packages/sim/src/space/stellar.ts`. The star classes are a small readable set, recorded in the glossary as **Star Class**: Red Dwarf, Orange Dwarf, Yellow Star, White Star, Blue-White Star, Blue Star, plus the rare Red Giant, White Dwarf and Pulsar (the materials canon needs pulsars for Nullstone). Proportions are 62.5% Red Dwarfs down to 0.6% Pulsars. Main-sequence stars get radius, brightness and temperature from mass; the rare ones draw radius and temperature. Color comes from temperature, with cut points at the main-sequence class boundaries so each class shows its own color. 28% binaries, 4% triples; a quarter of second stars are close, so planets circle both. Flags: `highRadiation` (Blue Stars, Pulsars), `stellarRemnant` (White Dwarfs, Pulsars), `flares` (35% of Red Dwarfs). The Habitable Zone uses Earth-relative starlight 1.1 to 0.36. All numbers are Q115 tuning; also added a **Habitable Zone** glossary entry.
