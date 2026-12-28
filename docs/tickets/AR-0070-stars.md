# AR-0070 — Stars

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0069](done/AR-0069-star-placement.md) |
| Canon | [0094](../lore/decisions/0094-galaxy-shape-and-generation.md) (G3), [0004](../lore/decisions/0004-seeded-generation.md), [glossary: System](../lore/glossary.md) |
| Branch | `feat-ar-0070-stars` |
| PR | |

## Context

A system is one or more stars and their bodies. The star sets the physics of everything around it (0094 G3).

## Requirements

1. For each system, from its seed: the main star's class (realistic proportions, mostly small cool stars), mass, radius, brightness, temperature and color.
2. Binary and occasional triple systems, with the companion's properties and separation.
3. Rare objects in small numbers: white dwarfs, neutron stars, and others listed in the tuning module, each with flags that later systems can use (for example high radiation).
4. A habitable-zone band computed from brightness, for body generation.
5. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
6. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] Class proportions over many seeds match the tuning targets within tolerance.
- [ ] Physical values are consistent (brightness from mass and class).
- [ ] Binaries and rare objects appear at their target rates.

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
