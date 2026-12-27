# AR-0319 — Anthropic client

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E33 AI writing layer |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0066](done/AR-0066-text-service.md) |
| Canon | [0083](../lore/decisions/0083-ai-model-and-spending.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md), [0103](../lore/decisions/0103-defaults-from-ticket-writing.md) |
| Branch | `feat-ar-0319-anthropic-client` |
| PR | |

## Context

AI text is written by Claude through the official SDK, only in the API, and is off by default.

## Requirements

1. `@anthropic-ai/sdk` client in `apps/api`; model configuration per text type (default `claude-opus-5-5`).
2. AI is **off by default**: the overall cap starts at $0 until the developer enables it (0101); then 0083 caps apply.
3. The API key lives only in the environment.

## Acceptance criteria

- [ ] With AI off, no API calls happen.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
