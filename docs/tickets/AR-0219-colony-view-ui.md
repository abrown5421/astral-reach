# AR-0219 — Colony view UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0213](AR-0213-power-staffing-upkeep-and-damage.md), [AR-0214](AR-0214-build-grid-and-zoning.md), [AR-0215](AR-0215-needs-and-coverage.md), [AR-0216](AR-0216-education-and-death-care.md), [AR-0217](AR-0217-layouts.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0069](../lore/decisions/0069-structures-and-colony-building.md), [0070](../lore/decisions/0070-colony-simulation.md) |
| Branch | `feat-ar-0219-colony-view-ui` |
| PR | |

## Context

The colony view is the city-builder at the heart of the civilization stages.

## Requirements

1. Region grid with placement, zoning, coverage overlays, power and staffing.
2. Structure panels and upgrades.
3. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Colony building works from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `young-colony`, zone, build, check coverage.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
