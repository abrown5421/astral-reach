# AR-0278 — Offers and counters

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E28 Trade and currency |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0277](AR-0277-credits-and-reference-value.md), [AR-0242](AR-0242-relationship-states.md) |
| Canon | [0077](../lore/decisions/0077-trade.md) |
| Branch | `feat-ar-0278-offers-and-counters` |
| PR | |

## Context

Trades between Commanders and Enclaves are offers, counters and acceptance.

## Requirements

1. Offers with items, delivery terms and expiry; counters; acceptance; NPC acceptance rules by favor and preferences.
2. Numbers are provisional entries in the tuning module tagged **Q104** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Nobody gives without receiving unless it's a gift.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
