# AR-0213 — Power, staffing, upkeep and damage

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0212](AR-0212-construction.md) |
| Canon | [0069](../lore/decisions/0069-structures-and-colony-building.md) |
| Branch | `feat-ar-0213-power-staffing-upkeep-and-damage` |
| PR | |

## Context

Structures need power, workers and upkeep, and can be damaged.

## Requirements

1. Power output and draw per holding; shortfalls; Surge Cell boost.
2. Staffing from jobs; job shares feed faction influence.
3. Upkeep; damage and repair.
4. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Shortfalls reduce output as specified.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
