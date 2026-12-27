# AR-0058 — Keeping the view fresh

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | [AR-0056](AR-0056-hud-frame.md) |
| Canon | [0002](../../lore/decisions/0002-time-model.md), [0012](../../lore/decisions/0012-commander-communication.md) (polling), [0036](../../lore/decisions/0036-quick-resolutions-batch-1.md) (no notifications) |
| Branch | `feat-ar-0058-keeping-the-view-fresh` |
| PR | [#65](https://github.com/abrown5421/astral-reach/pull/65) |

## Context

There are no push updates or notifications; the game shows what happened when the player looks. The app must refresh at sensible moments without hammering the API.

## Requirements

1. Refetch the view on an interval while the tab is visible (an engine setting), when the tab regains focus, and shortly after any visible timer reaches zero.
2. Pause polling while the tab is hidden.
3. Show the view's "as of" time and a subtle indicator while refreshing.
4. Back off on errors and rate limits (respect `Retry-After`).

## Acceptance criteria

- [x] Polling pauses when hidden and resumes on focus.
- [x] A timer ending triggers a refetch.
- [x] Errors back off.

## Test plan

**Automated:**
- Unit tests with fake timers.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Chat polling (E25 reuses the pattern).

## Notes

Keep the interval modest; the API rate limit (AR-0022) must comfortably allow it.

Built with: `galaxy/view-refresh.ts` (`useViewRefresh`) fetches a fresh view in these cases:
- every `viewRefreshInterval` (30 s, an engine setting) while the tab is visible, and nothing while it's hidden;
- when the tab becomes visible or the window regains focus, unless it fetched within 5 s;
- `timerEndRefreshDelay` (1.5 s) after any Timer inside the HUD reaches zero (`TimerDoneContext`).

Failures back off: the wait doubles from the interval up to `viewRefreshMaxBackoff` (5 min). A longer `Retry-After` wins (`ApiError.retryAfterMs`). Focus doesn't cut a backoff short.

The top bar shows "As of" (the view's server time), "Refreshing…" while a fetch is in flight, and "Couldn't refresh" or "Busy" with the server-time retry.

Also fixed: a failed refresh used to replace the HUD with the error screen. Now the last view stays.

Events that happen between views (a timer firing) still don't reach the feed, because views carry no events. That was noted on AR-0056.
