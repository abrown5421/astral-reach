# AR-0211 — Structures catalog

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0154](done/AR-0154-materials-catalog.md) |
| Canon | [0069](../lore/decisions/0069-structures-and-colony-building.md) |
| Branch | `feat-ar-0211-structures-catalog` |
| PR | |

## Context

Every department and service has structures with Mark I–III tiers.

## Requirements

1. Structure types (72j) as data: department structures (a department's level structure is its building), services, industry, defenses, containment, the Translocator Core and Anchors.
2. Mark tiers and requirements.
3. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Every listed structure parses.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
