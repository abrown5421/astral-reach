# AR-0210 — Holdings and hold strength

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0202](AR-0202-founding.md) |
| Canon | [0011](../lore/decisions/0011-home-world-and-hold-strength.md), [0069](../lore/decisions/0069-structures-and-colony-building.md), [0045](../lore/decisions/0045-ship-to-civilization.md) |
| Branch | `feat-ar-0210-holdings-and-hold-strength` |
| PR | |

## Context

Holdings can be on any uninhabited body; hold strength falls with distance from the home world.

## Requirements

1. Holdings: settle or conquer; record with location and type.
2. Hold strength by distance; weakest holdings lost first.
3. Measures providers for milestones (AR-0111).
4. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Hold strength follows distance.
- [ ] The home world can't be lost.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
