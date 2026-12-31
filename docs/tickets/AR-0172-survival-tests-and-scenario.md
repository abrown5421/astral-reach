# AR-0172 — Survival tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0163](done/AR-0163-starting-manifest.md), [AR-0164](done/AR-0164-food.md), [AR-0165](done/AR-0165-cryo-and-waking.md), [AR-0166](done/AR-0166-hunting.md), [AR-0167](done/AR-0167-injuries.md), [AR-0168](done/AR-0168-disease-and-outbreaks.md), [AR-0169](done/AR-0169-treatments-and-resistance.md), [AR-0170](done/AR-0170-pathogen-puzzle.md) |
| Canon | [0048](../lore/decisions/0048-food-guarantee.md), [0049](../lore/decisions/0049-nt7-clock-and-offline-safeguard.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0172-survival-tests-and-scenario` |
| PR | |

## Context

Survival clocks interact; worst cases need tests.

## Requirements

1. The lowest food roll finishes the opening arc without hunting.
2. A week offline with low food and an outbreak never collapses.
3. Waking never starves by standing order.
4. An `outbreak` scenario.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `outbreak`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
