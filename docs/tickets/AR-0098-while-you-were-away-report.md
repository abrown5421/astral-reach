# AR-0098 — "While you were away" report

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0096](done/AR-0096-activity-tracking.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0096](../lore/decisions/0096-lifecycle-details.md) (Y7), [0036](../lore/decisions/0036-quick-resolutions-batch-1.md) |
| Branch | `feat-ar-0098-while-you-were-away-report` |
| PR | |

## Context

Players aren't notified while away; on signing in they see a summary of what resolved since their last visit.

## Requirements

1. The read path returns the Commander's events since their **last visit** (AR-0096) as a report section of the view, grouped by kind (timers finished, decay, combat, favor, and so on as later epics add events).
2. In the HUD, show the report when it has content, dismissable, and keep it available in the event feed.
3. Cap its length with a "more in the feed" link.

## Acceptance criteria

- [ ] After an absence, the report lists what resolved meanwhile.
- [ ] After dismissing, it doesn't reappear for the same events.
- [ ] Long absences are summarized within the cap.

## Test plan

**Automated:**
- API tests for the events-since-visit query; component tests for the report.

**Manual:**
- Browser walk: load a scenario, skip 2 days, reload, and read the report.

## Out of scope

- Notifications (none, by 0036).

## Notes

Event text comes from templates (E06); keep report lines short.

Sound ([0122](../lore/decisions/0122-sound-effects.md)): when the report first shows, its events play as one batch (one cue), through the event sounds from [AR-0398](done/AR-0398-notice-and-event-sounds.md) if that has landed; otherwise AR-0398 wires it.
