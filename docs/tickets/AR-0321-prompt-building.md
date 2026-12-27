# AR-0321 — Prompt building

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E33 AI writing layer |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0319](AR-0319-anthropic-client.md), [AR-0065](done/AR-0065-player-text-sanitizing.md) |
| Canon | [0083](../lore/decisions/0083-ai-model-and-spending.md), [0035](../lore/decisions/0035-ai-characterization.md) |
| Branch | `feat-ar-0321-prompt-building` |
| PR | |

## Context

Prompts are built from seeded facts; player text is sanitized.

## Requirements

1. Prompt templates per text type with versions; sanitized player text.

## Acceptance criteria

- [ ] Prompts include only facts.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
