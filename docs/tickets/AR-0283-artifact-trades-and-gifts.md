# AR-0283 — Artifact trades and gifts

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E28 Trade and currency |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0278](AR-0278-offers-and-counters.md), [AR-0137](done/AR-0137-artifact-framework.md) |
| Canon | [0077](../lore/decisions/0077-trade.md) |
| Branch | `feat-ar-0283-artifact-trades-and-gifts` |
| PR | |

## Context

Artifacts trade by copy; gifts have caps; people and holdings can't be traded.

## Requirements

1. Artifact transfers through trades; daily gift caps by milestone for receivers; forbidden items refused.
2. Numbers are provisional entries in the tuning module tagged **Q104** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Gift caps hold.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
