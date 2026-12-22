# AR-0250 — Chat messaging

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E25 Chat and safety |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0249](AR-0249-comms-range.md), [AR-0015](done/AR-0015-mongodb-layer.md) |
| Canon | [0012](../lore/decisions/0012-commander-communication.md), [0087](../lore/decisions/0087-chat-safety.md) |
| Branch | `feat-ar-0250-chat-messaging` |
| PR | |

## Context

Chat between Commanders can be live but never changes game state.

## Requirements

1. Conversations and group channels stored in MongoDB; delivery by polling.
2. Message length, send rate and daily cap.
3. No chat path touches galaxy state.
4. Numbers are provisional entries in the tuning module tagged **Q113** (AR-0004).

## Acceptance criteria

- [ ] Limits apply.
- [ ] Chat never changes game state.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
