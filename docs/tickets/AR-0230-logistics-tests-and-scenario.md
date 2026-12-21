# AR-0230 — Logistics tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E22 Logistics |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0222](AR-0222-cargo-and-transfers.md), [AR-0223](AR-0223-haulers.md), [AR-0224](AR-0224-current-landscape.md), [AR-0225](AR-0225-probes-and-route-puzzle.md), [AR-0226](AR-0226-supply-routes.md), [AR-0227](AR-0227-networks-and-stock-rules.md), [AR-0228](AR-0228-translocator.md) |
| Canon | [0068](../lore/decisions/0068-logistics.md), [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0230-logistics-tests-and-scenario` |
| PR | |

## Context

Logistics must never be worse than the tables and must stay safe offline.

## Requirements

1. Property: no Route exceeds the tables.
2. Offline route losses capped.
3. Translocator restrictions.
4. A `network` scenario.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `network`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
