# AR-0255 — Moderation Queue

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E25 Chat and safety |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0254](AR-0254-reports-and-auto-mute.md), [AR-0036](done/AR-0036-roles-and-admin-guard.md) |
| Canon | [0087](../lore/decisions/0087-chat-safety.md), [0052](../lore/decisions/0052-authentication-and-accounts.md) |
| Branch | `feat-ar-0255-moderation-queue` |
| PR | |

## Context

Admins review reports in an admin area.

## Requirements

1. Moderation Queue for admins (role guard): view evidence, dismiss, warn, mute, suspend chat, ban.
2. Audit log of actions.

## Acceptance criteria

- [ ] Only admins reach the queue.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
