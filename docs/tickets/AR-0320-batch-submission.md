# AR-0320 — Batch submission

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E33 AI writing layer |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0319](AR-0319-anthropic-client.md) |
| Canon | [0083](../lore/decisions/0083-ai-model-and-spending.md), [0035](../lore/decisions/0035-ai-characterization.md) |
| Branch | `feat-ar-0320-batch-submission` |
| PR | |

## Context

Texts are written lazily through the Message Batches API, with no background jobs.

## Requirements

1. The first request needing a text stores the template and submits a batch item; later requests poll and store results.

## Acceptance criteria

- [ ] Templates show until AI text arrives.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
