# AR-0098 — "While you were away" report

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | S |
| Depends on | [AR-0096](AR-0096-activity-tracking.md), [AR-0056](AR-0056-hud-frame.md) |
| Canon | [0096](../../lore/decisions/0096-lifecycle-details.md) (Y7), [0036](../../lore/decisions/0036-quick-resolutions-batch-1.md) |
| Branch | `feat-ar-0098-while-you-were-away-report` |
| PR | [#152](https://github.com/abrown5421/astral-reach/pull/152) |

## Context

Players aren't notified while away; on signing in they see a summary of what resolved since their last visit.

## Requirements

1. The read path returns the Commander's events since their **last visit** (AR-0096) as a report section of the view, grouped by kind (timers finished, decay, combat, favor, and so on as later epics add events).
2. In the HUD, show the report when it has content, dismissable, and keep it available in the event feed.
3. Cap its length with a "more in the feed" link.

## Acceptance criteria

- [x] After an absence, the report lists what resolved meanwhile.
- [x] After dismissing, it doesn't reappear for the same events.
- [x] Long absences are summarized within the cap.

## Test plan

**Automated:**
- API tests for the events-since-visit query; component tests for the report.

**Manual:**
- Browser walk: load a scenario, skip 2 days, reload, and read the report.

## Out of scope

- Notifications (none, by 0036).

## Notes

Event text comes from templates (E06); keep report lines short.

Sound ([0122](../../lore/decisions/0122-sound-effects.md)): when the report first shows, its events play as one batch (one cue), through the event sounds from [AR-0398](AR-0398-notice-and-event-sounds.md) if that has landed; otherwise AR-0398 wires it.

Built with: Built with: events weren't stored anywhere, so galaxy state version 6 adds `eventLogs`: each active Commander's most recent events they may perceive (`eventsFor`), oldest first, capped at `eventLogLimit` (100, engine tuning); migration 5→6 starts them empty. `logEvents` runs on every save: `writeGalaxy` logs timer events and the change's own, and the read path logs the timers it resolves (saved with them); the scenario runner logs the same way. Because resolution is deterministic, whichever request saves logs the same events, so a Commander's report includes timers another Commander's request resolved. A new base view part `report` lists the logged events after the stored last visit; the read path builds the view before recording this visit, so the report counts from the previous one, and the stored visit (saved once it's 5 minutes old, AR-0096) starts the next report afresh. Web: the HUD shows a dismissable "While you were away" notice atop the event feed, one line per event kind (latest text, ×count), at most 5 lines, then "N more in the feed". Its events go into the feed once (`reportReceived`) and play as one sound batch; dismissing remembers the newest event in localStorage so the same events don't come back. `neglect-decay` gets feed text and the `notify-warning` cue. New scenario `away-report`. Also fixed: the invite and expedition API tests now start at the TTL-safe clock (a rate-limit counter could expire mid-test), and the Postman Galaxy → Views keys check (stale since the interface part). Walk: a new Playwright test loads `away-report`, skips 2 days, reads the report, dismisses it and reloads; Postman Activity, Views (View request), Scenarios and Invite codes passed against the local API, and the local galaxies migrated to version 6.
