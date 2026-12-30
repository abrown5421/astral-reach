# AR-0215 — Needs and coverage

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0214](AR-0214-build-grid-and-zoning.md), [AR-0121](done/AR-0121-internal-factions.md) |
| Canon | [0070](../lore/decisions/0070-colony-simulation.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0215-needs-and-coverage` |
| PR | |

## Context

Colonies need services; unmet needs cause trouble, capped offline.

## Requirements

1. Needs and service coverage radii and capacities.
2. Needs met share feeds Prosperity (AR-0123).
3. Unmet-need events, capped offline, never cascading to collapse.
4. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Coverage computes correctly.
- [ ] Offline caps hold.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
