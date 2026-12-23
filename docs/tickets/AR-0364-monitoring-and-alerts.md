# AR-0364 — Monitoring and alerts

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E37 Launch readiness |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0018](done/AR-0018-error-format-and-logging.md), [AR-0023](done/AR-0023-api-deploy.md) |
| Canon | [0031](../lore/decisions/0031-hosting.md) |
| Branch | `chore-ar-0364-monitoring-and-alerts` |
| PR | |

## Context

Errors and downtime should be noticed.

## Requirements

1. Health endpoint checks, error-rate alerts using Render and Atlas features (no new paid services without approval).

## Acceptance criteria

- [ ] Alerts fire on a forced error.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- Force an error and see the alert.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
