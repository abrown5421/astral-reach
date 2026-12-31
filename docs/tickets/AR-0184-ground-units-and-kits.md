# AR-0184 — Ground units and Equipment Kits

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0181](AR-0181-forces-model.md), [AR-0160](done/AR-0160-recipes-and-fabrication.md) |
| Canon | [0089](../lore/decisions/0089-forces-and-battle-log.md), [0059](../lore/decisions/0059-combat.md) |
| Branch | `feat-ar-0184-ground-units-and-kits` |
| PR | |

## Context

Ground forces are squads fitted to conditions.

## Requirements

1. Squad types: Infantry, Recon, Engineers, Armor (and others per 0089); Drone Squads from a later milestone (no human casualties, weak to EMI, rigid cohesion).
2. Equipment Kits as recipes fitting squads to cold, toxic air, high gravity, EMI.
3. Training at the Barracks (E21 structure) from workers.
4. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Squads and kits validate.
- [ ] Drone losses cost no favor.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
