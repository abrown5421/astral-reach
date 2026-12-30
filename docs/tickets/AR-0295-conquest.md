# AR-0295 — Conquest

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E30 Plunder and raids |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0189](AR-0189-engagements.md), [AR-0121](done/AR-0121-internal-factions.md) |
| Canon | [0072](../lore/decisions/0072-plunder-and-raids.md), [0011](../lore/decisions/0011-home-world-and-hold-strength.md) |
| Branch | `feat-ar-0295-conquest` |
| PR | |

## Context

Conquest takes a holding and what's in it; the home world can't be taken.

## Requirements

1. Holding transfer; population joins as a low-favor faction; evacuation during the delay.
2. Numbers are provisional entries in the tuning module tagged **Q102** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] The home world refuses conquest.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
