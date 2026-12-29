# AR-0201 — Habitability tiers

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E20 Founding and the home world |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0072](done/AR-0072-body-physics-and-habitability.md) |
| Canon | [0065](../lore/decisions/0065-the-home-world.md) |
| Branch | `feat-ar-0201-habitability-tiers` |
| PR | |

## Context

A world's factors set its habitability tier and what a colony can do there.

## Requirements

1. Factor scales and the five tiers (Ideal, Habitable, Marginal, Harsh, Hostile) with their housing and farming rules.
2. Hidden terraforming ceilings per world.
3. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Tiers follow factors.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
