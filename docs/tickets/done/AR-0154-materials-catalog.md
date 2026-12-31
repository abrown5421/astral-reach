# AR-0154 — Materials catalog, cargo and storage

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Done |
| Size | M |
| Depends on | [AR-0004](AR-0004-tuning-module.md), [AR-0092](AR-0092-commander-and-starting-state.md) |
| Canon | [0038](../../lore/decisions/0038-resources-and-materials.md), [0043](../../lore/decisions/0043-material-list-size.md), [0074](../../lore/decisions/0074-master-material-list.md), [0066](../../lore/decisions/0066-milestones.md), [0044](../../lore/decisions/0044-material-list-additions.md) |
| Branch | `feat-ar-0154-materials-catalog` |
| PR | [#212](https://github.com/abrown5421/astral-reach/pull/212) |

## Context

Every material in the master list is data with its category, tier and processing path.

## Requirements

1. The master material list (0074) as data: category, tier (raw, refined, component), real or invented, rarity, processing path.
2. Inventory per location (the vessel; holdings later) with **cargo capacity** and storage raised by milestones (unlock registry).
3. Inventory view part.
4. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Every listed material parses.
- [x] Cargo limits are enforced.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/materials/`.

- **Catalog** (`catalog.ts`): the master list (0074) as data.
  - 43 raw materials (35 real, 8 invented), plus Nutrillium Ore; 59 refined materials and 14 components.
  - Each has its category (the list's groups, then Refined materials and Components), tier, real or invented, rarity, and processing path: what a raw material refines into, what a refined one comes from. Rarities are the generator's own (`space/materials.ts`).
  - Refined materials include the intermediates the list's recipes need (nickel, chromium, tin, carbon, methyl stock, potash, …). Component recipes are AR-0160.
- **Stockpiles** (state v29, with a migration): kg of each material per Commander, for now in the vessel's **cargo hold**. Holdings add theirs in E21.
  - Capacity by cargo tier: 2,000 kg, then 5,000 kg from milestone 2 (Q99).
  - Gains load only what fits. A cancelled task's refund always goes back in, even over capacity, so nothing is lost; then nothing more fits until the hold is below capacity.
  - NT isn't cargo: it stays in the Nutrillium stock and containment.
- **`material` task input:** tasks take materials from the cargo hold and give them back on cancel. Relief can now hand out materials too.
- **Jump drive upgrades take their materials** (AR-0149's data): stage 2 takes 40 kg Cobalt Ore and 80 kg Nickel Ore.
- **`stockpiles` view part:** capacity, used, free and the items in list order.
- **`grant-dev-materials`** (local and test): loads a material as if mined, only what fits.
- **Test fix:** scenario loads in the library test get 30 s; `survey-ready` timed out at 5 s with every project testing at once.

Walk (Postman, new **Materials** folder, local API): the hold starts empty with 2,000 kg free; 1,500 kg Iron Ore loads; of 800 kg Basalt only 500 fits; an unlisted material is refused (400). The Travel folder still passes.
