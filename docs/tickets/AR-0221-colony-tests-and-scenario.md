# AR-0221 — Colony tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0210](AR-0210-holdings-and-hold-strength.md), [AR-0212](AR-0212-construction.md), [AR-0213](AR-0213-power-staffing-upkeep-and-damage.md), [AR-0214](AR-0214-build-grid-and-zoning.md), [AR-0215](AR-0215-needs-and-coverage.md), [AR-0216](AR-0216-education-and-death-care.md), [AR-0217](AR-0217-layouts.md), [AR-0218](AR-0218-governors-and-policies.md) |
| Canon | [0069](../lore/decisions/0069-structures-and-colony-building.md), [0070](../lore/decisions/0070-colony-simulation.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0221-colony-tests-and-scenario` |
| PR | |

## Context

Colonies need catch-up and offline-cap tests.

## Requirements

1. Colony growth is identical across catch-up patterns.
2. Unmet needs offline never cascade.
3. A `young-colony` scenario.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `young-colony`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
