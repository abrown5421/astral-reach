# AR-0180 — Opening arc tests and scenarios

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E17 The opening arc |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0174](AR-0174-diagnosis-and-repair-pool.md), [AR-0175](AR-0175-core-repairs.md), [AR-0176](AR-0176-pool-repairs.md), [AR-0177](AR-0177-hacking-puzzle-engine.md), [AR-0178](AR-0178-drive-control-core-and-first-jump.md) |
| Canon | [0056](../lore/decisions/0056-jump-drive-repair.md), [0088](../lore/decisions/0088-repair-pool.md), [0061](../lore/decisions/0061-no-unwinnable-states.md), [0048](../lore/decisions/0048-food-guarantee.md) |
| Branch | `test-ar-0180-opening-arc-tests-and-scenarios` |
| PR | |

## Context

Every start must finish the arc.

## Requirements

1. For many seeds, the arrival system has everything each damaged part needs (generator invariant).
2. Total effort is equal across starts.
3. The arc completes within the food and NT-7 floors.
4. Scenarios `fresh-start` and `drive-almost-fixed`.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenarios load in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load both scenarios.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
