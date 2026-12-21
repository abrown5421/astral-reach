# AR-0280 — Standing agreements

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E28 Trade and currency |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0279](AR-0279-delivery-and-escrow.md) |
| Canon | [0077](../lore/decisions/0077-trade.md) |
| Branch | `feat-ar-0280-standing-agreements` |
| PR | |

## Context

Repeating trades with notice to end.

## Requirements

1. Standing agreements with schedules and notice periods.
2. Numbers are provisional entries in the tuning module tagged **Q104** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Agreements repeat and end with notice.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
