# AR-0153 — Travel tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E14 Travel and Nutrillium |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0146](done/AR-0146-nutrillium-stock-and-containment.md), [AR-0147](done/AR-0147-consumable-boosts.md), [AR-0148](done/AR-0148-in-system-travel.md), [AR-0149](done/AR-0149-jump-drive-stages.md), [AR-0150](done/AR-0150-jumps.md), [AR-0151](done/AR-0151-stranding-and-residual-ore.md) |
| Canon | [0022](../lore/decisions/0022-stranding-recovery.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0102](../lore/decisions/0102-the-nutrillium-ladder.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0153-travel-tests-and-scenario` |
| PR | |

## Context

Travel and stranding need solvability and catch-up tests.

## Requirements

1. Every generated system supports an escape jump from residual ore (generator invariant).
2. Decay and incidents are identical across catch-up patterns.
3. A stranded vessel always reaches a jump again.
4. A `ready-to-jump` scenario: a repaired drive with NT-8 and NT-9 in stock.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `ready-to-jump` and jump.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
