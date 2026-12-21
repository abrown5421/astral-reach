# AR-0279 — Delivery and escrow

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E28 Trade and currency |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0278](AR-0278-offers-and-counters.md), [AR-0226](AR-0226-supply-routes.md) |
| Canon | [0077](../lore/decisions/0077-trade.md), [0068](../lore/decisions/0068-logistics.md) |
| Branch | `feat-ar-0279-delivery-and-escrow` |
| PR | |

## Context

Currency moves instantly; goods move physically and can be intercepted.

## Requirements

1. Escrow for goods-for-currency, released on arrival, returned if lost; depot swaps for goods-for-goods.
2. Numbers are provisional entries in the tuning module tagged **Q104** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Escrow resolves correctly in every case.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
