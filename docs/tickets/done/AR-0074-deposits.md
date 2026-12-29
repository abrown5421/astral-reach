# AR-0074 — Deposits

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | L |
| Depends on | [AR-0072](AR-0072-body-physics-and-habitability.md), [AR-0073](AR-0073-regions.md) |
| Canon | [0094](../../lore/decisions/0094-galaxy-shape-and-generation.md) (G3, G4), [0074](../../lore/decisions/0074-master-material-list.md), [0022](../../lore/decisions/0022-stranding-recovery.md), [0060](../../lore/decisions/0060-refining.md), [materials](../../lore/world/materials.md), [glossary: Deposit](../../lore/glossary.md) |
| Branch | `feat-ar-0074-deposits` |
| PR | [#112](https://github.com/abrown5421/astral-reach/pull/112) |

## Context

Deposits are what the economy runs on. Physics decides which materials a body can hold; distance from the starting regions decides how likely and rich rarer ones are (0094 G4). Every system holds residual Nutrillium ore (0022).

## Requirements

1. A material table in the sim from the master list (0074): each material's rarity and the body types, compositions and conditions it can occur in ("found is driven by physics").
2. For each body (and region, for solid bodies): deposits with material, region, amount and quality, using odds that combine physics with the **rarity zone** (distance from the nearest starting-region center, from AR-0068).
3. **Nutrillium deposits** with a seeded **grade**, rarer and richer away from starts, and **residual Nutrillium ore in every system** (0022), never zero.
4. Gas giant and atmosphere deposits (hydrogen, helium-3, methane and so on) in their atmosphere layers.
5. Deposits store no depletion here; depletion and regrowth are stored changes (E15).
6. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
7. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Deposits only appear where physics allows.
- [x] Rare materials become more likely with distance from starts.
- [x] Every system has residual Nutrillium ore.
- [x] Amounts and grades are deterministic.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Statistical tests for rarity by zone; an invariant test for residual ore in every system over many seeds.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Survey estimates and the scan puzzle (E13).
- Mining, depletion and regrowth (E15).
- Arrival-system top-ups (AR-0077).

## Notes

Residual ore amounts must cover the stranding worst case (0062: about 180 kg of ore for one jump with the crude protocol); AR-0080 checks it.

Built with: Built the material table (`space/materials.ts`: 37 generated raw materials from the master list, each with its rarity and a physics rule for where it occurs; the 6 from life, Ferals and salvage are left to E08 and AR-0078) and `generateBodyDeposits` / `generateSystemDeposits` (`space/deposits.ts`). Deposits sit in a region, an Atmosphere Layer, a whole belt or comet, or a solid body's air, with an amount in kg, a Richness, and an Ore Grade for Nutrillium ore. Odds and Richness rise with the Rarity Zone (start < 250 ly, near < 800, far < 1600, remote); every candidate draws the same numbers in every zone, so a farther zone only adds deposits and improves grades. Regolith covers every airless surface. Each system's residual Nutrillium ore (250–600 kg, above the 180 kg stranding worst case) sits on a body picked from the system seed; a system that rolled no bodies now keeps one lone comet so it always has a host (0022). Defaults where canon is silent: the zone distances, Hadalite and Nullstone as special-place materials with flat odds, graded Nutrillium on any solid place, residual ore never on a giant. All numbers are Q115 tuning entries. Glossary: Richness.
