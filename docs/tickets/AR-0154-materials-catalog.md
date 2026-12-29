# AR-0154 — Materials catalog, cargo and storage

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0004](done/AR-0004-tuning-module.md), [AR-0092](done/AR-0092-commander-and-starting-state.md) |
| Canon | [0038](../lore/decisions/0038-resources-and-materials.md), [0043](../lore/decisions/0043-material-list-size.md), [0074](../lore/decisions/0074-master-material-list.md), [0066](../lore/decisions/0066-milestones.md), [0044](../lore/decisions/0044-material-list-additions.md) |
| Branch | `feat-ar-0154-materials-catalog` |
| PR | |

## Context

Every material in the master list is data with its category, tier and processing path.

## Requirements

1. The master material list (0074) as data: category, tier (raw, refined, component), real or invented, rarity, processing path.
2. Inventory per location (the vessel; holdings later) with **cargo capacity** and storage raised by milestones (unlock registry).
3. Inventory view part.
4. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Every listed material parses.
- [ ] Cargo limits are enforced.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
