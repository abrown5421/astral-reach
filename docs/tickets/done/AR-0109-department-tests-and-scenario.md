# AR-0109 — Department tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E10 Departments |
| Status | Done |
| Size | M |
| Depends on | [AR-0103](AR-0103-queues-and-cancelling.md), [AR-0104](AR-0104-duration-formula.md), [AR-0105](AR-0105-crew-and-transfers.md), [AR-0106](AR-0106-department-heads.md), [AR-0107](AR-0107-department-levels.md) |
| Canon | [0055](../../lore/decisions/0055-department-mechanics.md), [0097](../../lore/decisions/0097-department-details.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [CLAUDE.md](../../../CLAUDE.md) testing rules |
| Branch | `test-ar-0109-department-tests-and-scenario` |
| PR | [#163](https://github.com/abrown5421/astral-reach/pull/163) |

## Context

Departments run while players are offline. Their edge cases need focused tests and a scenario for browser walks.

## Requirements

1. Catch-up: full queues in every department running through 3 days offline give the same result in one advance and many small ones.
2. Zero crew: a department with no crew still completes tasks at minimum speed.
3. A head dying while offline installs a Deputy and waits for the choice.
4. Cancel refunds inputs in full.
5. A `busy-vessel` scenario: all nine departments with tasks running and queued, one head vacancy.

## Acceptance criteria

- [x] All listed tests pass.
- [x] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `busy-vessel` and walk through the panel.

## Out of scope

- Later systems' tasks.

## Notes

Use the catch-up harness from AR-0011.

Built with: `packages/sim/src/departments/offline.test.ts` covers departments while the Commander is away, using the catch-up harness (AR-0011):
- **Full queues:** all nine starting departments, each with a drill running and three queued, run through 3 days offline with seeded crew and heads. One advance, hourly steps and seeded random steps give the same state and events. All 36 tasks finish, each queue in order.
- **Zero crew:** a department with no crew and no head (a Deputy) still finishes its tasks in its one slot at the slowest crew factor (×2, 0062 92a), one after the other.
- **Head leaving offline:** a Deputy takes over at the departure time, and a task already running keeps its duration. No one is appointed however long the Commander stays away. The three candidates wait unchanged, a new task runs at neutral head speed, and the choice still works on return.
- **Cancel:** inputs come back in full, even near the end of a task (2.5 ore, exactly), and the queued task starts and takes its own.

`scenarios/busy-vessel.json`: one Commander about four days in (101 real hours). Medical's head has just left, so a Deputy and three candidates wait. Each of the nine departments has a 60-game-day drill running and three 5-day drills queued. The library check runs it with its expectations.

Walk: a second Playwright spec on busy-vessel chooses Medical's head, removes a queued Science drill, cancels the running one (the next starts at once), moves 2 crew to Engineering, skips 12 hours and sees every drill done and the crew arrived. The full e2e suite passed (4 tests).
