# AR-0323 — Spending caps and ledger

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E33 AI writing layer |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0319](AR-0319-anthropic-client.md) |
| Canon | [0083](../lore/decisions/0083-ai-model-and-spending.md) |
| Branch | `feat-ar-0323-spending-caps-and-ledger` |
| PR | |

## Context

Per-galaxy and overall monthly caps.

## Requirements

1. A spend ledger in MongoDB; caps ($15 per galaxy, $120 overall per month once enabled); over-cap falls back to templates.

## Acceptance criteria

- [ ] Caps stop calls.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
