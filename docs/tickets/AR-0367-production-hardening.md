# AR-0367 — Production hardening

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E37 Launch readiness |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0039](done/AR-0039-dev-tools-guard.md), [AR-0038](done/AR-0038-same-origin-routing.md) |
| Canon | [0051](../lore/decisions/0051-dev-workflow-and-testing.md), [0091](../lore/decisions/0091-no-custom-domain-yet.md) |
| Branch | `chore-ar-0367-production-hardening` |
| PR | |

## Context

Production must refuse dev tools and leak nothing.

## Requirements

1. Audit: DEV_TOOLS off, secrets only in Render, security headers, rate limits, cookie settings on the Render domains.
2. Email: a real provider is chosen (with the developer's approval and its cost) and sends in production, replacing the not-configured sender ([0110](../lore/decisions/0110-email-provider-deferred.md)). Its key lives only in Render's environment settings.

## Acceptance criteria

- [ ] The audit checklist passes.
- [ ] Verification and reset emails arrive in production.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- Walk the checklist on the deployed services.

## Out of scope

- Anything not listed above.

## Notes

- From AR-0023 ([0108](../lore/decisions/0108-first-api-deploy.md)): before launch, drop the `astral-reach-production` database's pre-launch contents (anything the free deploy collected), so players start on an empty one. Indexes are recreated on the next start.

Follow canon terms exactly.
