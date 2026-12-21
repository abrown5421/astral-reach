# AR-0253 — Word filter and links

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E25 Chat and safety |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0250](AR-0250-chat-messaging.md) |
| Canon | [0087](../lore/decisions/0087-chat-safety.md) |
| Branch | `feat-ar-0253-filters` |
| PR | |

## Context

Slurs are refused; profanity filtering is the reader's choice; no links.

## Requirements

1. Server-side blocklist refuses messages and tells the sender why.
2. Optional per-reader profanity filter, off by default.
3. URLs show as plain text.

## Acceptance criteria

- [ ] Blocked terms are refused.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
