# AR-0181 — Forces model

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0010](done/AR-0010-timer-engine.md) |
| Canon | [0059](../lore/decisions/0059-combat.md), [0089](../lore/decisions/0089-forces-and-battle-log.md), [0050](../lore/decisions/0050-losing-the-vessel.md) |
| Branch | `feat-ar-0181-forces-model` |
| PR | |

## Context

Battles are fought by ships, ground squads and static defenses, each with known stats.

## Requirements

1. Ship stats: Integrity, Cohesion, Firepower, Speed, Sensors, role (line, escort, support, scout); subsystems (Engines, Weapons, Sensors, Comms, Shields, Life Support) damaged separately.
2. Ground squad stats: Personnel, Equipment, Training, Cohesion, Doctrine.
3. Static defense stats.
4. Fleets and ground forces as groups with a location; the flagship is a ship that can be disabled, never destroyed (0050).
5. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Forces validate.
- [ ] The flagship can't be destroyed.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
