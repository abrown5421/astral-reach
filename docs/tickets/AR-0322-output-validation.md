# AR-0322 — Output validation

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E33 AI writing layer |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0320](AR-0320-batch-submission.md) |
| Canon | [0083](../lore/decisions/0083-ai-model-and-spending.md), [0035](../lore/decisions/0035-ai-characterization.md) |
| Branch | `feat-ar-0322-output-validation` |
| PR | |

## Context

AI output is Zod-checked; failures fall back to templates.

## Requirements

1. Validation per text type; content rules; fallback.

## Acceptance criteria

- [ ] Invalid output never stores.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
