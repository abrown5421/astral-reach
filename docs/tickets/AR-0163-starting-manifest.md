# AR-0163 — Starting manifest

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0092](done/AR-0092-commander-and-starting-state.md), [AR-0154](done/AR-0154-materials-catalog.md) |
| Canon | [0047](../lore/decisions/0047-starting-inventory.md), [0048](../lore/decisions/0048-food-guarantee.md), [0049](../lore/decisions/0049-nt7-clock-and-offline-safeguard.md) |
| Branch | `feat-ar-0163-starting-manifest` |
| PR | |

## Context

Every vessel starts with a seeded kit of the same total value; only the mix varies.

## Requirements

1. Roll the starting manifest within canon ranges (food, NT-7 6–10 game years, NT-8, NT-9, Medpacs, Credits, materials) to two decimals.
2. Equal total value within a galaxy; the lowest food roll covers the opening arc without hunting (0048).
3. A visible manifest view.
4. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Kits are equal in value.
- [ ] The food floor holds for every roll.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
