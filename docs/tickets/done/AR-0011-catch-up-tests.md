# AR-0011 — Catch-up tests

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | M |
| Depends on | [AR-0010](AR-0010-timer-engine.md) |
| Canon | [0002](../../lore/decisions/0002-time-model.md), [0061](../../lore/decisions/0061-no-unwinnable-states.md), [CLAUDE.md](../../../CLAUDE.md) testing rules |
| Branch | `test-ar-0011-catch-up-tests` |
| PR | [#13](https://github.com/abrown5421/astral-reach/pull/13) |

## Context

Testing rules require timer and catch-up logic to be tested across large time gaps. The key property: the galaxy ends in the same state however often it was looked at.

## Requirements

1. Build a reusable test harness in `packages/sim` that runs a scripted set of commands and timers to a target time in two ways: one big `advanceTo`, and many small steps (every minute, hour or random fixed-seed intervals).
2. Assert that both paths give identical state and identical events.
3. Cover gaps of hours, days and weeks (up to at least 8 real weeks), with chains of dependent timers and many simultaneous ones.
4. Add a performance check: catching up a galaxy with a realistic number of pending timers over 8 weeks stays within a budget that suits a request (record the budget in the test).
5. Make the harness reusable by later epics for their own timer kinds.

## Acceptance criteria

- [x] Step-size equivalence holds across all covered gaps.
- [x] The harness is documented and used by at least one stand-in scenario.
- [x] The performance check passes and states its budget.

## Test plan

**Automated:**
- The harness itself and its tests.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- Offline safeguard behavior (tested in the epics that add those rules).
- Scenario files for dev tools (E04).

## Notes

If equivalence ever fails, it means some rule reads state between steps that it shouldn't: fix the rule, not the test.
