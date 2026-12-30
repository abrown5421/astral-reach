# AR-0282 — Dominions, currencies and the Mint

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E28 Trade and currency |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0277](AR-0277-credits-and-reference-value.md), [AR-0113](done/AR-0113-unlock-registry.md), [AR-0211](AR-0211-structures-catalog.md) |
| Canon | [0077](../lore/decisions/0077-trade.md) |
| Branch | `feat-ar-0282-dominions-currencies-and-the-mint` |
| PR | |

## Context

At milestone 16 a Commander names their dominion and currency; the Mint turns precious metals into currency.

## Requirements

1. Naming (filtered); Mint conversion ratios per metal; exchange.
2. Numbers are provisional entries in the tuning module tagged **Q104** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Names filter; Mint ratios apply.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
