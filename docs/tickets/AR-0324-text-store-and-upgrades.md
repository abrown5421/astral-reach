# AR-0324 — Text store and upgrades

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E33 AI writing layer |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0320](AR-0320-batch-submission.md), [AR-0066](done/AR-0066-text-service.md) |
| Canon | [0083](../lore/decisions/0083-ai-model-and-spending.md), [0093](../lore/decisions/0093-template-text-storage.md) |
| Branch | `feat-ar-0324-text-store-and-upgrades` |
| PR | |

## Context

AI text is stored once per galaxy with its source, model and prompt version.

## Requirements

1. The texts collection; first-read time; upgrade pass rewrites only unread text.

## Acceptance criteria

- [ ] Read text is never rewritten.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
