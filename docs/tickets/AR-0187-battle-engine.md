# AR-0187 — Battle engine

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0181](AR-0181-forces-model.md), [AR-0182](AR-0182-hulls-modules-and-designs.md), [AR-0184](AR-0184-ground-units-and-kits.md), [AR-0185](AR-0185-static-defenses.md), [AR-0186](AR-0186-crew-upkeep-and-readiness.md) |
| Canon | [0059](../lore/decisions/0059-combat.md) |
| Branch | `feat-ar-0187-battle-engine` |
| PR | |

## Context

Combat is resolved by the sim from forces, positions, orders and doctrine. No live control.

## Requirements

1. Integrity, Cohesion and Pressure per side; Position, Disruption; breaking and leaving the fight.
2. Phases (0059 88c); orders (ship and ground) and doctrine set before battle.
3. Environment shapes the fight (terrain, atmosphere, gravity, nebulae).
4. Deterministic: seeded per battle; large battles group units so the sim stays cheap (88q).
5. Outputs results and an event list for the Battle Log (AR-0190).
6. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Battles are deterministic per seed.
- [ ] Breaking ends a side's fight.
- [ ] Large battles stay within a time budget.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
