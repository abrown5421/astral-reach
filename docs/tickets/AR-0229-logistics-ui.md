# AR-0229 — Logistics UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E22 Logistics |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0225](AR-0225-probes-and-route-puzzle.md), [AR-0226](AR-0226-supply-routes.md), [AR-0227](AR-0227-networks-and-stock-rules.md), [AR-0228](AR-0228-translocator.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0068](../lore/decisions/0068-logistics.md), [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md) |
| Branch | `feat-ar-0229-logistics-ui` |
| PR | |

## Context

Players plan Routes and run supply.

## Requirements

1. Route planner with probe readouts and projections.
2. Supply routes and network rules.
3. Translocator panel.
4. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Logistics works from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `young-colony`, probe a leg, save a Route, set a supply route.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
