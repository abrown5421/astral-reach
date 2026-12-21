# AR-0239 — Succession tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E23 Commander and succession |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0231](AR-0231-commander-record.md), [AR-0232](AR-0232-death-and-plots.md), [AR-0233](AR-0233-successor-bank-and-heir-designate.md), [AR-0234](AR-0234-succession-flow.md), [AR-0235](AR-0235-longevity-regimen.md), [AR-0236](AR-0236-conduct-and-reputation.md) |
| Canon | [0084](../lore/decisions/0084-succession-details.md), [0081](../lore/decisions/0081-commander-style.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0239-succession-tests-and-scenario` |
| PR | |

## Context

Succession must never trap a player.

## Requirements

1. Death while offline waits for the player.
2. A candidate always differs in band.
3. The dip never opens a Crisis.
4. An `aging-commander` scenario.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `aging-commander`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
