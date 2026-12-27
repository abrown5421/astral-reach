# AR-0193 — Forces UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0182](AR-0182-hulls-modules-and-designs.md), [AR-0184](AR-0184-ground-units-and-kits.md), [AR-0186](AR-0186-crew-upkeep-and-readiness.md), [AR-0189](AR-0189-engagements.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0089](../lore/decisions/0089-forces-and-battle-log.md), [0059](../lore/decisions/0059-combat.md) |
| Branch | `feat-ar-0193-forces-ui` |
| PR | |

## Context

Players design ships, build forces and set orders.

## Requirements

1. Ship design editor with slot, power and mass budgets and stat readouts.
2. Fleets and squads lists; Captains; readiness and upkeep.
3. Orders and doctrine setup; standing orders.
4. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Every forces action works from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: design a ship, form a fleet, set doctrine.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
