# AR-0171 — Survival UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0164](done/AR-0164-food.md), [AR-0165](done/AR-0165-cryo-and-waking.md), [AR-0166](done/AR-0166-hunting.md), [AR-0169](done/AR-0169-treatments-and-resistance.md), [AR-0170](done/AR-0170-pathogen-puzzle.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0047](../lore/decisions/0047-starting-inventory.md), [0041](../lore/decisions/0041-disease-and-medicine.md) |
| Branch | `feat-ar-0171-survival-ui` |
| PR | |

## Context

Players need to see their clocks and run the medical bay.

## Requirements

1. Manifest and clocks: food and NT-7 time left, crew and passengers.
2. Waking and rationing controls.
3. Medical bay: injuries, outbreaks, treatments, resistance.
4. Lab test board for the pathogen puzzle.
5. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Every survival action works from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `outbreak`, run lab tests, name the pathogen, treat.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
