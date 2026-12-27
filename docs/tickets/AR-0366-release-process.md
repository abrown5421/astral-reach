# AR-0366 — Release process

| Field | Value |
|-------|-------|
| Type | docs |
| Epic | E37 Launch readiness |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0023](done/AR-0023-api-deploy.md), [AR-0060](done/AR-0060-static-site-deploy.md) |
| Canon | [0051](../lore/decisions/0051-dev-workflow-and-testing.md), [0076](../lore/decisions/0076-version-control-and-ticketing.md) |
| Branch | `docs-ar-0366-release-process` |
| PR | |

## Context

Releases need a repeatable process.

## Requirements

1. A release procedure in docs/procedures: versioning, migrations, generator and template version bumps, rollback.

## Acceptance criteria

- [ ] The procedure is documented.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- Dry-run a release.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
