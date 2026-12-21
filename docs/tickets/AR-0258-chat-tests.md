# AR-0258 — Chat tests

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E25 Chat and safety |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0250](AR-0250-chat-messaging.md), [AR-0251](AR-0251-hails.md), [AR-0252](AR-0252-player-controls.md), [AR-0253](AR-0253-filters.md), [AR-0254](AR-0254-reports-and-auto-mute.md), [AR-0255](AR-0255-moderation-queue.md), [AR-0256](AR-0256-retention.md) |
| Canon | [0087](../lore/decisions/0087-chat-safety.md), [0012](../lore/decisions/0012-commander-communication.md) |
| Branch | `test-ar-0258-chat-tests` |
| PR | |

## Context

Chat safety needs API tests.

## Requirements

1. Limits, filters, controls, reports, auto-mute and retention against a test database.

## Acceptance criteria

- [ ] All listed tests pass.

## Test plan

**Automated:**
- API tests against the test database.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
