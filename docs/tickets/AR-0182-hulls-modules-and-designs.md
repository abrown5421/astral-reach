# AR-0182 — Hulls, modules and Ship Designs

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0181](AR-0181-forces-model.md), [AR-0137](done/AR-0137-artifact-framework.md), [AR-0113](done/AR-0113-unlock-registry.md) |
| Canon | [0089](../lore/decisions/0089-forces-and-battle-log.md) |
| Branch | `feat-ar-0182-hulls-modules-and-designs` |
| PR | |

## Context

Ships are hulls fitted with modules within slot, power and mass budgets.

## Requirements

1. The eight hull classes with their roles and Shipyard Mark requirements.
2. Modules: kinetic, beam, missile, Rift (AR-0183), point defense, shields, armor, Rift Damper, sensors, engines, hangar, troop bay, cargo, repair bay.
3. Design validation (slots, power, mass) and light counters (beams vs armor, kinetics vs shields, missiles vs point defense, Rift vs shields and armor).
4. **A.R.I. Standard Designs** for every hull; player **Ship Design** artifacts (no hidden values).
5. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Invalid designs are rejected with reasons.
- [ ] Standard Designs exist for every hull.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
