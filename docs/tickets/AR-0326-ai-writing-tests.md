# AR-0326 — AI writing tests

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E33 AI writing layer |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0319](AR-0319-anthropic-client.md), [AR-0320](AR-0320-batch-submission.md), [AR-0321](AR-0321-prompt-building.md), [AR-0322](AR-0322-output-validation.md), [AR-0323](AR-0323-spending-caps-and-ledger.md), [AR-0324](AR-0324-text-store-and-upgrades.md) |
| Canon | [0083](../lore/decisions/0083-ai-model-and-spending.md) |
| Branch | `test-ar-0326-ai-writing-tests` |
| PR | |

## Context

The AI layer must be safe and cheap.

## Requirements

1. Mocked SDK tests for batching, validation, caps and fallback.

## Acceptance criteria

- [ ] All listed tests pass.

## Test plan

**Automated:**
- API tests with a mocked SDK.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
