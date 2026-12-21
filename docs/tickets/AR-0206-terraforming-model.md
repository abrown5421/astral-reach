# AR-0206 — Terraforming model

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E20 Founding and the home world |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0201](AR-0201-habitability-tiers.md) |
| Canon | [0078](../lore/decisions/0078-puzzle-layers.md), [0065](../lore/decisions/0065-the-home-world.md) |
| Branch | `feat-ar-0206-terraforming-model` |
| PR | |

## Context

A world's factors are coupled: runaway greenhouse, snowball, organisms.

## Requirements

1. Seeded hidden link strengths and ceilings per world.
2. A step function from levers (greenhouse gases, reflectivity, water import, processors, shielding, organisms) to factor changes.
3. Floors: never below the home world's founding tier, nor any world worse than before.
4. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] The model is deterministic.
- [ ] Floors hold.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
