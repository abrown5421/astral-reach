# AR-0363 — Backups and restore

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E37 Launch readiness |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0015](done/AR-0015-mongodb-layer.md) |
| Canon | [0031](../lore/decisions/0031-hosting.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md) |
| Branch | `chore-ar-0363-backups-and-restore` |
| PR | |

## Context

The database needs backups and a tested restore.

## Requirements

1. Atlas backup settings; a restore drill documented in docs/procedures.

## Acceptance criteria

- [ ] A restore drill succeeds.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- Run the restore drill.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
