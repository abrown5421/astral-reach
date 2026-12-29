# AR-0261 — A.R.I. Stations

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E26 A.R.I. |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0078](done/AR-0078-sites.md), [AR-0259](AR-0259-ari-stance-and-pledge.md) |
| Canon | [0080](../lore/decisions/0080-the-line-of-defection.md), [0027](../lore/decisions/0027-ari-presence-and-defection.md) |
| Branch | `feat-ar-0261-ari-stations` |
| PR | |

## Context

A.R.I. Stations handle orders, tithe delivery and Credits, and launch battalions.

## Requirements

1. Station services: orders, tithe delivery, A.R.I. Credits exchange.
2. Stations as battalion origins.
3. Numbers are provisional entries in the tuning module tagged **Q106** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Station services work in range.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
