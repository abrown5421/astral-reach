# AR-0163 — Starting manifest

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Done |
| Size | M |
| Depends on | [AR-0092](AR-0092-commander-and-starting-state.md), [AR-0154](AR-0154-materials-catalog.md) |
| Canon | [0047](../../lore/decisions/0047-starting-inventory.md), [0048](../../lore/decisions/0048-food-guarantee.md), [0049](../../lore/decisions/0049-nt7-clock-and-offline-safeguard.md) |
| Branch | `feat-ar-0163-starting-manifest` |
| PR | [#221](https://github.com/abrown5421/astral-reach/pull/221) |

## Context

Every vessel starts with a seeded kit of the same total value; only the mix varies.

## Requirements

1. Roll the starting manifest within canon ranges (food, NT-7 6–10 game years, NT-8, NT-9, Medpacs, Credits, materials) to two decimals.
2. Equal total value within a galaxy; the lowest food roll covers the opening arc without hunting (0048).
3. A visible manifest view.
4. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Kits are equal in value.
- [x] The food floor holds for every roll.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/survival/` (manifest, ship stores, view part); state v32 adds `stores`.

- **Rolled kit** (0047, 0049): NT-8 and NT-9 come from the Nutrillium stock's own roll. Medpacs (20–40), A.R.I. Credits (500–1,500) and the structural stock and spare components in the hold (Steel, Aluminum, Polymers, Copper, Solder, Sensors, Power Cells: a few kg each) are rolled in range. Food (8–12 game years of the awake crew's eating) and NT-7 (6–10 game years of cryostasis for 2,500 passengers) split what's left of the fixed total value. Amounts are kept to two decimals, and the credits absorb the rounding.
- **Equal value** (77d): every kit is worth the same, to a hundredth of a credit. The total is every range's middle, valued by a provisional per-item table (Q95; not a trade price).
- **Ship stores:** food, the water, oxygen and nitrogen tanks, Medpacs and credits live in the vessel's stores, not the 2,000 kg cargo hold (food alone is about 240 t). NT-7 joins the Nutrillium stock.
- **Food guarantee** (0048): the lowest roll (8 game years) covers a 6-game-year opening arc with a 25% margin, with no hunting (`survival.openingArc`, Q95).
- **Manifest view part:** the kit as it arrived (crew, passengers, every item, the total value) and the ship stores now.
- Too thin for repairs: no kit can build a Structural Frame or draw Wiring.

Walk (API, local, `fresh-start`): the manifest view showed 90 crew, 2,500 passengers, 248 t of food (11 game years), 184.55 kg of NT-7 (7.4 game years), 34 Medpacs, 639.40 credits and 24.37 kg of structural stock in the hold, worth 23,075.50 credits.
