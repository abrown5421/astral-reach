# AR-0096 — Activity tracking

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | S |
| Depends on | [AR-0092](AR-0092-commander-and-starting-state.md), [AR-0020](AR-0020-command-path.md), [AR-0037](AR-0037-account-deletion.md) |
| Canon | [0010](../../lore/decisions/0010-permanent-galaxies-neglect-decay.md), [0096](../../lore/decisions/0096-lifecycle-details.md) (Y1) |
| Branch | `feat-ar-0096-activity-tracking` |
| PR | [#150](https://github.com/abrown5421/astral-reach/pull/150) |

## Context

Neglect decay starts after a grace period without activity, and activity is any command the Commander sends (0096 Y1).

## Requirements

1. The command path (AR-0020) sets the acting Commander's **last activity** time to the command's server time.
2. Reads and sign-ins don't change last activity; reads update **last visit** (for the report in AR-0098).
3. Commanders of deleted or closed accounts are marked **ownerless** (AR-0037) and never get new activity.
4. Dev actions don't count as activity.

## Acceptance criteria

- [x] Commands update last activity; reads don't.
- [x] Reads update last visit.
- [x] Ownerless Commanders stay inactive.

## Test plan

**Automated:**
- API tests for each case.

**Manual:**
- Postman: send a command and read the dev state to see the times.

## Out of scope

- Decay (AR-0097).

## Notes

Saving last visit on reads uses the read path's opportunistic save (AR-0021); a skipped save just means the report may repeat a little next time.

Built with: Built with: sim `recordActivity` and `recordVisit` (`commanders/activity.ts`) move a Commander's `lastActivityAt` / `lastVisitAt` forward, never back, and leave ownerless and unknown Commanders unchanged. The command path records both for applied commands only (a rejection saves nothing, so it records nothing). The read path records the visit in the view's state and saves it only when the stored one is at least `visitSaveInterval` old (5 minutes, engine tuning), so polling doesn't write the galaxy on every read; a skipped save on conflict just leaves the older visit. Sign-ins, reads (for activity), dev actions and system actions never record activity. Commands sent with the dev header count, as any command does. Sim tests for both functions; 6 API tests against a real database (command, rejection and invalid command, reads within and past the interval, ownerless, dev action, a week-long gap). Walk: the new Postman folder Galaxy → Activity passed against the local API.
