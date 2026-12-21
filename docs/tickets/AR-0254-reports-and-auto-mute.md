# AR-0254 — Reports and auto-mute

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E25 Chat and safety |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0250](AR-0250-chat-messaging.md), [AR-0251](AR-0251-hails.md) |
| Canon | [0087](../lore/decisions/0087-chat-safety.md) |
| Branch | `feat-ar-0254-reports-and-auto-mute` |
| PR | |

## Context

Reports freeze evidence; several reports mute a sender automatically.

## Requirements

1. A report snapshots the message plus about 20 around it.
2. Reasons include harassment, hate, threats, doxxing, sexual content, real-money trading, impersonating staff, Hail Spam.
3. Auto-mute when several different players report within a window, until reviewed.
4. Numbers are provisional entries in the tuning module tagged **Q113** (AR-0004).

## Acceptance criteria

- [ ] Snapshots survive deletion.
- [ ] Auto-mute triggers at the threshold.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
