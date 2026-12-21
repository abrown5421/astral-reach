# AR-0294 — Raids

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E30 Plunder and raids |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0189](AR-0189-engagements.md), [AR-0210](AR-0210-holdings-and-hold-strength.md) |
| Canon | [0072](../lore/decisions/0072-plunder-and-raids.md) |
| Branch | `feat-ar-0294-raids` |
| PR | |

## Context

Raids take a share of a site's stockpile and damage structures.

## Requirements

1. Share by hold strength and margin of victory; capped by cargo; bunkers and depot vaults shelter part.
2. Numbers are provisional entries in the tuning module tagged **Q102** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Shares and shelter apply.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
