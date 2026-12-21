# AR-0296 — Interception

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E30 Plunder and raids |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0226](AR-0226-supply-routes.md), [AR-0189](AR-0189-engagements.md) |
| Canon | [0072](../lore/decisions/0072-plunder-and-raids.md), [0068](../lore/decisions/0068-logistics.md) |
| Branch | `feat-ar-0296-interception` |
| PR | |

## Context

Cargo in transit can be hit.

## Requirements

1. Interception battles on routes; escrow interaction (AR-0279).
2. Numbers are provisional entries in the tuning module tagged **Q102** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Intercepted cargo moves correctly.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
