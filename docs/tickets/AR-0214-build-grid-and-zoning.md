# AR-0214 — Build grid and zoning

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0210](AR-0210-holdings-and-hold-strength.md), [AR-0211](AR-0211-structures-catalog.md) |
| Canon | [0070](../lore/decisions/0070-colony-simulation.md) |
| Branch | `feat-ar-0214-build-grid-and-zoning` |
| PR | |

## Context

Each region has a build grid; housing and commerce grow in zones.

## Requirements

1. A grid per region; plots and footprints.
2. Zoning with demand-driven growth; direct placement.
3. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Zones grow from demand.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
