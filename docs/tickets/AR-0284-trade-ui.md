# AR-0284 — Trade UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E28 Trade and currency |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0278](AR-0278-offers-and-counters.md), [AR-0279](AR-0279-delivery-and-escrow.md), [AR-0280](AR-0280-standing-agreements.md), [AR-0281](AR-0281-trade-hubs.md), [AR-0282](AR-0282-dominions-currencies-and-the-mint.md), [AR-0283](AR-0283-artifact-trades-and-gifts.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0077](../lore/decisions/0077-trade.md) |
| Branch | `feat-ar-0284-trade-ui` |
| PR | |

## Context

Players make and manage trades.

## Requirements

1. Offer builder with reference values; incoming and active trades; standing agreements; hubs.
2. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Trading works from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `trader`, trade with an Enclave.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
