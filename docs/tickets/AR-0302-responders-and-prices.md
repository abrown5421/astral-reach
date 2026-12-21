# AR-0302 — Responders and rescue prices

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E31 Distress beacons |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0301](AR-0301-beacon-range-and-broadcast.md), [AR-0278](AR-0278-offers-and-counters.md) |
| Canon | [0086](../lore/decisions/0086-distress-beacons.md), [0077](../lore/decisions/0077-trade.md) |
| Branch | `feat-ar-0302-responders-and-prices` |
| PR | |

## Context

Enclaves, Commanders and sometimes A.R.I. answer, for a price.

## Requirements

1. NPC offers: reference value × desperation markup × favor; payment in resources, currency, debt or favor obligation.
2. A.R.I. answers only with a Station in range and high favor; Commanders answer through trade.
3. Numbers are provisional entries in the tuning module tagged **Q112** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Prices follow the formula.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
