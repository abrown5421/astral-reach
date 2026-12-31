# AR-0212 — Construction

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0211](AR-0211-structures-catalog.md), [AR-0210](AR-0210-holdings-and-hold-strength.md), [AR-0160](done/AR-0160-recipes-and-fabrication.md) |
| Canon | [0069](../lore/decisions/0069-structures-and-colony-building.md) |
| Branch | `feat-ar-0212-construction` |
| PR | |

## Context

Structures are built from components by tasks.

## Requirements

1. Build tasks with recipes and times; upgrades in place to Mark II–III.
2. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Builds complete with inputs.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
