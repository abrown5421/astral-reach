# AR-0058 — Keeping the view fresh

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0002](../lore/decisions/0002-time-model.md), [0012](../lore/decisions/0012-commander-communication.md) (polling), [0036](../lore/decisions/0036-quick-resolutions-batch-1.md) (no notifications) |
| Branch | `feat-ar-0058-keeping-the-view-fresh` |
| PR | |

## Context

There are no push updates or notifications; the game shows what happened when the player looks. The app must refresh at sensible moments without hammering the API.

## Requirements

1. Refetch the view on an interval while the tab is visible (an engine setting), when the tab regains focus, and shortly after any visible timer reaches zero.
2. Pause polling while the tab is hidden.
3. Show the view's "as of" time and a subtle indicator while refreshing.
4. Back off on errors and rate limits (respect `Retry-After`).

## Acceptance criteria

- [ ] Polling pauses when hidden and resumes on focus.
- [ ] A timer ending triggers a refetch.
- [ ] Errors back off.

## Test plan

**Automated:**
- Unit tests with fake timers.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Chat polling (E25 reuses the pattern).

## Notes

Keep the interval modest; the API rate limit (AR-0022) must comfortably allow it.
