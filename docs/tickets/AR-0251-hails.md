# AR-0251 — Hails

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E25 Chat and safety |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0250](AR-0250-chat-messaging.md) |
| Canon | [0087](../lore/decisions/0087-chat-safety.md), [0086](../lore/decisions/0086-distress-beacons.md) |
| Branch | `feat-ar-0251-hails` |
| PR | |

## Context

Anyone in range can be hailed; receiving a Hail is Detection of the sender.

## Requirements

1. Hails to any Commander in range, no count limit; receiving one adds Detection.
2. Hail Spam reports lead to a Hail pause and Hail Cooldown ladder.
3. Numbers are provisional entries in the tuning module tagged **Q113** (AR-0004).

## Acceptance criteria

- [ ] Hails detect the sender.
- [ ] The spam ladder applies.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
