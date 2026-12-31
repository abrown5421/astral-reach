# AR-0277 — A.R.I. Credits and reference value

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E28 Trade and currency |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0154](done/AR-0154-materials-catalog.md) |
| Canon | [0039](../lore/decisions/0039-currency-and-trade-value.md), [0077](../lore/decisions/0077-trade.md) |
| Branch | `feat-ar-0277-credits-and-reference-value` |
| PR | |

## Context

A.R.I. Credits are the common currency; every offer shows a reference value.

## Requirements

1. Credits balance; reference value per material and artifact kind.
2. Numbers are provisional entries in the tuning module tagged **Q104** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Reference values compute deterministically.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
