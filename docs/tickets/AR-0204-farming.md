# AR-0204 — Farming

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E20 Founding and the home world |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0202](AR-0202-founding.md), [AR-0147](done/AR-0147-consumable-boosts.md) |
| Canon | [0065](../lore/decisions/0065-the-home-world.md), [0040](../lore/decisions/0040-food-medicine-logistics.md) |
| Branch | `feat-ar-0204-farming` |
| PR | |

## Context

Farming feeds the colony.

## Requirements

1. Farming department tasks; outdoor farms, greenhouses and enclosed farms by tier.
2. Crops with yields; Bloom fertilizer boost with flaw risk.
3. First harvest event (Settlement milestone).
4. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Yields follow tier and farm type.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
