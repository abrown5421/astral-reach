# AR-0143 — System map and body panel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0133](done/AR-0133-system-sweep.md), [AR-0134](done/AR-0134-survey-levels.md), [AR-0135](done/AR-0135-estimates-and-capability.md), [AR-0136](done/AR-0136-survey-events.md), [AR-0141](done/AR-0141-naming-bodies.md), [AR-0142](done/AR-0142-local-star-chart.md), [AR-0059](done/AR-0059-map-foundation.md) |
| Canon | [0054](../lore/decisions/0054-exploring-a-system.md), [0100](../lore/decisions/0100-surveying-details.md), [0045](../lore/decisions/0045-ship-to-civilization.md), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0143-system-map-and-body-panel` |
| PR | |

## Context

The system map is where the Commander explores.

## Requirements

1. System map on the map foundation (AR-0059): star, known bodies with designations and names, orbits, the vessel.
2. Body panel: known facts by level, estimates with ranges, survey actions with time and requirements, naming when allowed.
3. Sweep action with its readout; survey finds shown as events.
4. Local star chart view from milestone 2.
5. Glossary terms exactly; accessibility baseline (0092).

## Acceptance criteria

- [ ] Only known bodies and facts appear.
- [ ] Survey and sweep actions start from the map.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `survey-ready`, sweep, scan a planet, skip time, read estimates, name a body.

## Out of scope

- Sector and galaxy maps (later epics).

## Notes

Estimates should read naturally ("roughly 2,000–6,000 t").
