# AR-0367 — Production hardening

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E37 Launch readiness |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0039](AR-0039-dev-tools-guard.md), [AR-0038](AR-0038-same-origin-routing.md) |
| Canon | [0051](../lore/decisions/0051-dev-workflow-and-testing.md), [0091](../lore/decisions/0091-no-custom-domain-yet.md) |
| Branch | `chore-ar-0367-production-hardening` |
| PR | |

## Context

Production must refuse dev tools and leak nothing.

## Requirements

1. Audit: DEV_TOOLS off, secrets only in Render, security headers, rate limits, cookie settings on the Render domains.

## Acceptance criteria

- [ ] The audit checklist passes.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- Walk the checklist on the deployed services.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
