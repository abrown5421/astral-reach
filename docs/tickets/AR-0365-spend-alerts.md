# AR-0365 — Spend alerts

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E37 Launch readiness |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0323](AR-0323-spending-caps-and-ledger.md) |
| Canon | [0083](../lore/decisions/0083-ai-model-and-spending.md), [0031](../lore/decisions/0031-hosting.md) |
| Branch | `chore-ar-0365-spend-alerts` |
| PR | |

## Context

Costs stay near zero and visible.

## Requirements

1. Alerts from the AI spend ledger; Render and Atlas budget notices.

## Acceptance criteria

- [ ] Alerts trigger at thresholds.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- Lower a threshold and see the alert.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
