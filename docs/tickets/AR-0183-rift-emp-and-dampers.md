# AR-0183 — Rift munitions, EMP Charges and Rift Dampers

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0182](AR-0182-hulls-modules-and-designs.md), [AR-0146](done/AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0102](../lore/decisions/0102-the-nutrillium-ladder.md), [0089](../lore/decisions/0089-forces-and-battle-log.md) |
| Branch | `feat-ar-0183-rift-emp-and-dampers` |
| PR | |

## Context

NT-5 is the galaxy's common weapon: it displaces targets forward in time.

## Requirements

1. Rift munitions fire at **Charge 1–3**: more NT-5 per shot, further displacement, higher misfire odds.
2. Against ships: Integrity damage that partly ignores shields and armor. Against ground forces: displaced units leave the battle and return later (a timer), with low cohesion, possibly elsewhere in the system; displacement is capped at a few real days and units always return.
3. Misfires apply the same rules to the firer's own units.
4. **Rift Dampers** (NT-6 module) reduce Rift effects; **EMP Charges** (NT-2) disrupt Drone Squads and Drone Wings.
5. Numbers are provisional entries in the tuning module tagged **Q119** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Displaced units always return.
- [ ] Charge levels scale cost, distance and risk.
- [ ] Dampers and EMP apply.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
