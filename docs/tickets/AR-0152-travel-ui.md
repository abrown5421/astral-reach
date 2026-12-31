# AR-0152 — Travel UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0150](done/AR-0150-jumps.md), [AR-0151](done/AR-0151-stranding-and-residual-ore.md), [AR-0143](done/AR-0143-system-map-and-body-panel.md) |
| Canon | [0017](../lore/decisions/0017-travel-and-jump-drive.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md) |
| Branch | `feat-ar-0152-travel-ui` |
| PR | |

## Context

Travel happens from the system map and the star chart.

## Requirements

1. Plot a course on the system map with NT-8 cost and time; thruster option with its time.
2. Jump from the star chart: range ring, preview with costs and stranding warning, a 1–3 minute countdown, cancel.
3. Nutrillium panel: stock per behavior, containment use, decay, vent controls.
4. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Course and jump flows work end to end.
- [ ] Warnings show before risky jumps.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `ready-to-jump`, plot a course, jump, cancel a jump, vent byproducts.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
