# AR-0256 — Retention

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E25 Chat and safety |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0250](AR-0250-chat-messaging.md), [AR-0254](AR-0254-reports-and-auto-mute.md) |
| Canon | [0087](../lore/decisions/0087-chat-safety.md), [0031](../lore/decisions/0031-hosting.md), [0103](../lore/decisions/0103-defaults-from-ticket-writing.md) |
| Branch | `feat-ar-0256-retention` |
| PR | |

## Context

Messages and reports are kept only as long as needed, with no background jobs.

## Requirements

1. Retention periods; expired data purged lazily on access and by an admin action (the API runs no scheduled jobs).
2. Numbers are provisional entries in the tuning module tagged **Q113** (AR-0004).

## Acceptance criteria

- [ ] Expired data never returns in responses.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
